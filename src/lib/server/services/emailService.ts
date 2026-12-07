// src/lib/server/services/emailService.ts
import nodemailer, { type Transporter } from 'nodemailer';
import {
	SMTP_HOST,
	SMTP_PORT,
	SMTP_USER,
	SMTP_PASS,
	SMTP_FROM
} from '$env/static/private';
import { PUBLIC_APP_URL, PUBLIC_APP_NAME } from '$env/static/public';
import {
	getAdminEmailAddresses,
	getUserEmailWithSettings
} from '$lib/server/queries/userQueries';
import { renderWelcomeEmail } from '$lib/server/email/templates/welcomeTemplate';
import { renderUserApprovalEmail } from '$lib/server/email/templates/userApprovalTemplate';
import {
	getTxStatusEmailSubject,
	renderTxStatusEmail,
	type TxStatusEmailStatus
} from '$lib/server/email/templates/txStatusTemplate';
import {
	getKycStatusEmailSubject,
	renderKycStatusEmail,
	type KycStatusEmailStatus
} from '$lib/server/email/templates/kycStatusTemplate';
import { renderTicketReplyEmail } from '$lib/server/email/templates/ticketReplyTemplate';
import { renderAdminAlertEmail } from '$lib/server/email/templates/adminAlertTemplate';
import { renderSecurityAlertEmail } from '$lib/server/email/templates/securityAlertTemplate';
import { renderPasswordResetEmail } from '$lib/server/email/templates/passwordResetTemplate';
import { renderTwoFactorOtpEmail } from '$lib/server/email/templates/twoFactorOtpTemplate';
import { renderWithdrawalOtpEmail } from '$lib/server/email/templates/withdrawalOtpTemplate';
import { renderEmailVerificationEmail } from '$lib/server/email/templates/emailVerificationTemplate';
import {
	getBankAccountEmailSubject,
	renderBankAccountStatusEmail,
	type BankAccountEmailStatus
} from '$lib/server/email/templates/bankAccountTemplate';

let transporter: Transporter | null = null;
let etherealPreview = false;

const APP_URL = PUBLIC_APP_URL || 'http://localhost:5173';
const APP_NAME = PUBLIC_APP_NAME || 'App Name';
const FROM = SMTP_FROM || 'noreply@cypherwallet.tech';

async function getTransporter(): Promise<Transporter> {
	if (transporter) return transporter;

	const port = Number(SMTP_PORT || 587);
	const unconfigured = !SMTP_USER || SMTP_USER === 'your-ethereal-user';

	if (unconfigured) {
		const account = await nodemailer.createTestAccount();
		etherealPreview = true;
		transporter = nodemailer.createTransport({
			host: account.smtp.host,
			port: account.smtp.port,
			secure: account.smtp.secure,
			auth: { user: account.user, pass: account.pass }
		});
		console.log('[email] Using Ethereal test account:', account.user);
		return transporter;
	}

	transporter = nodemailer.createTransport({
		host: SMTP_HOST,
		port,
		secure: port === 465,
		auth: { user: SMTP_USER, pass: SMTP_PASS },
		tls: { rejectUnauthorized: true }
	});

	try {
		await transporter.verify();
		console.log(`[email] SMTP connected to ${SMTP_HOST}:${port}`);
	} catch (err) {
		console.error(`[email] SMTP connection failed:`, err);
	}

	return transporter;
}

async function sendEmail(to: string, subject: string, html: string) {
	try {
		const t = await getTransporter();
		const info = await t.sendMail({ from: FROM, to, subject, html });
		if (etherealPreview) {
			const preview = nodemailer.getTestMessageUrl(info);
			if (preview) console.log(`[email] Preview for "${subject}" → ${preview}`);
		} else {
			console.log(`[email] sent "${subject}" to ${to} (${info.messageId})`);
		}
	} catch (err) {
		console.error(`[email] failed to send "${subject}" to ${to}:`, err);
	}
}

async function getRecipient(userId: string): Promise<{ email: string; name: string } | null> {
	const row = await getUserEmailWithSettings(userId);
	if (!row) return null;
	if (row.emailNotifications === false) return null;
	return { email: row.email, name: row.name };
}

export async function sendWithdrawalOtpEmail(
	email: string,
	code: string,
	amount: string,
	currency: string
): Promise<void> {
	await sendEmail(
		email,
		'Withdrawal Verification Code',
		renderWithdrawalOtpEmail(code, amount, currency)
	);
}

export async function sendWelcomeEmail(email: string, name: string) {
	await sendEmail(
		email,
		`Welcome to ${APP_NAME}.`,
		renderWelcomeEmail({ name, appUrl: APP_URL })
	);
}

export async function sendUserApprovalEmail(userId: string) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	await sendEmail(
		recipient.email,
		`Your account has been approved — ${APP_NAME}.`,
		renderUserApprovalEmail({ name: recipient.name, appUrl: APP_URL })
	);
}

export async function sendTxStatusEmail(
	userId: string,
	txId: string,
	status: TxStatusEmailStatus,
	reason?: string
) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	await sendEmail(
		recipient.email,
		getTxStatusEmailSubject(status),
		renderTxStatusEmail({ txId, status, reason })
	);
}

export async function sendKycStatusEmail(
	userId: string,
	status: KycStatusEmailStatus,
	tier?: number,
	reason?: string
) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	await sendEmail(
		recipient.email,
		getKycStatusEmailSubject(status),
		renderKycStatusEmail({ status, tier, reason })
	);
}

export async function sendTxApprovalNotification(
	txId: string,
	amountUSD: number,
	userName: string,
	txType: string
) {
	const targets = await getAdminEmailAddresses();
	if (targets.length === 0) return;

	const html = renderAdminAlertEmail({ userName, txType, amountUSD, txId, appUrl: APP_URL });
	const subject = `[Admin] Pending review: ${txType} $${amountUSD.toFixed(2)}`;
	for (const email of targets) {
		await sendEmail(email, subject, html);
	}
}

export async function sendTicketReplyEmail(userId: string, ticketId: string, message: string) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	const messageSnippet = message.length > 240 ? message.slice(0, 240) + '…' : message;
	await sendEmail(
		recipient.email,
		`New reply on ticket #${ticketId}`,
		renderTicketReplyEmail({ ticketId, messageSnippet, appUrl: APP_URL })
	);
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
	await sendEmail(
		email,
		`Reset your password — ${APP_NAME}.`,
		renderPasswordResetEmail({ resetUrl })
	);
}

export async function sendTwoFactorOTPEmail(email: string, otp: string) {
	await sendEmail(
		email,
		`${otp} — ${APP_NAME}. verification code`,
		renderTwoFactorOtpEmail({ otp })
	);
}

export async function sendEmailVerificationEmail(email: string, verifyUrl: string) {
	await sendEmail(
		email,
		`Verify your email — ${APP_NAME}.`,
		renderEmailVerificationEmail({ verifyUrl })
	);
}

export async function sendBankAccountStatusEmail(
	userId: string,
	status: BankAccountEmailStatus,
	bankName: string,
	last4: string,
	reason?: string
) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	await sendEmail(
		recipient.email,
		getBankAccountEmailSubject(status),
		renderBankAccountStatusEmail({ status, bankName, last4, reason, appUrl: APP_URL })
	);
}

export async function sendSecurityAlertEmail(
	userId: string,
	action: string,
	ipAddress: string | null
) {
	const recipient = await getRecipient(userId);
	if (!recipient) return;
	await sendEmail(
		recipient.email,
		'Security alert',
		renderSecurityAlertEmail({ action, ipAddress })
	);
}
