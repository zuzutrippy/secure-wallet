// src/routes/(app)/bank-withdrawals/+page.server.ts
import { fail } from '@sveltejs/kit';
import { readFormString } from '$lib/server/utils/formHelpers';
import { checkSlidingWindow, checkWithdrawalLimit } from '$lib/server/core/rateLimiter';
import { getRateLimit } from '$lib/server/core/rateLimitConfig';
import { createWithdrawalWithApproval } from '$lib/server/services/withdrawalService';
import { getWalletsByUserId } from '$lib/server/queries/walletQueries';
import { getWithdrawalsByUserId } from '$lib/server/queries/withdrawalQueries';
import { getUserEmailById } from '$lib/server/queries/userQueries';
import { generateOtp, verifyOtp } from '$lib/server/utils/otpHelpers';
import { sendWithdrawalOtpEmail } from '$lib/server/services/emailService';
import { normalizeIban, validateIban } from '$lib/utils/bankUtils';
import type { Actions, PageServerLoad } from './$types';

const FIAT_WALLETS = ['EUR', 'USD'];

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const [allWallets, withdrawals] = await Promise.all([
		getWalletsByUserId(userId),
		getWithdrawalsByUserId(userId)
	]);

	const fiatWallets = allWallets
		.filter((w) => FIAT_WALLETS.includes(w.symbol))
		.map((w) => ({
			symbol: w.symbol,
			name: w.symbol === 'EUR' ? 'Euro Wallet' : 'USD Wallet',
			amount: w.amount,
			amountUSD: w.amountUSD,
			icon: w.icon
		}));

	return {
		fiatWallets,
		withdrawals: withdrawals.map((wd) => ({
			id: wd.id,
			bankName: wd.bankName,
			accountName: wd.accountName,
			iban: wd.iban,
			accountNumber: wd.accountNumber ?? '',
			amount: wd.amount,
			currency: wd.currency,
			status: wd.status,
			createdAt: wd.createdAt.toISOString()
		}))
	};
};

export const actions: Actions = {
	sendOtp: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const amount = readFormString(form, 'amount');
		const currency = readFormString(form, 'currency');

		if (!amount || !currency) {
			return fail(400, { error: 'Amount and currency are required' });
		}

		const code = generateOtp(userId, 'withdrawal');
		const email = await getUserEmailById(userId);
		if (email) {
			await sendWithdrawalOtpEmail(email, code, amount, currency);
		}

		return { otpSent: true };
	},

	createWithdrawal: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const { maxAttempts, windowMs } = getRateLimit('withdrawal');
		const rateCheck = checkSlidingWindow(userId, 'withdrawal', maxAttempts, windowMs);
		if (!rateCheck.allowed) {
			return fail(429, { error: 'Too many requests. Please wait a moment.' });
		}

		const form = await request.formData();
		const bankName = readFormString(form, 'bankName');
		const accountName = readFormString(form, 'accountName');
		const iban = readFormString(form, 'iban');
		const accountNumber = readFormString(form, 'accountNumber');
		const currency = readFormString(form, 'currency');
		const amountStr = readFormString(form, 'amount');
		const otp = readFormString(form, 'otp');

		if (!bankName || !accountName || !iban || !accountNumber) {
			return fail(400, { error: 'All bank details are required' });
		}

		const normalizedIban = normalizeIban(iban);
		const ibanCheck = validateIban(normalizedIban);
		if (!ibanCheck.valid) {
			return fail(400, { error: ibanCheck.error ?? 'Invalid IBAN' });
		}
		if (!FIAT_WALLETS.includes(currency)) {
			return fail(400, { error: 'Only EUR and USD withdrawals are supported' });
		}
		const amount = parseFloat(amountStr);
		if (!Number.isFinite(amount) || amount <= 0) {
			return fail(400, { error: 'Enter a valid positive amount' });
		}
		if (!/^\d{6}$/.test(otp)) {
			return fail(400, { error: 'Enter the 6-digit verification code' });
		}

		if (!verifyOtp(userId, 'withdrawal', otp)) {
			return fail(400, { error: 'Invalid or expired verification code' });
		}

		const limitCheck = await checkWithdrawalLimit(userId, amount);
		if (!limitCheck.allowed) {
			return fail(400, { error: limitCheck.reason });
		}

		const result = await createWithdrawalWithApproval({
			userId,
			bankName,
			accountName,
			iban: normalizedIban,
			accountNumber,
			token: currency,
			amount: amountStr,
			ipAddress: getClientAddress()
		});

		if ('error' in result && result.error) {
			return fail(400, { error: result.error });
		}

		return {
			success: true,
			id: result.id,
			status: result.status,
			holdReason: result.holdReason ?? 'processing'
		};
	}
};
