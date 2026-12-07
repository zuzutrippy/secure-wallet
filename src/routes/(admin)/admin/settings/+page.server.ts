// src/routes/(admin)/admin/settings/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import {
	createApprovalRule,
	deleteApprovalRule,
	getAllApprovalRules,
	toggleApprovalRule
} from '$lib/server/queries/approvalRuleQueries';
import {
	getAllFeeScheduleEntries,
	updateFeeScheduleEntry
} from '$lib/server/queries/feeScheduleQueries';
import {
	createStakeOption,
	deleteStakeOption,
	getAllStakeOptions,
	getTotalStakedByToken,
	updateStakeOption
} from '$lib/server/queries/stakeQueries';
import { getAllSupportedTokenSymbols } from '$lib/server/queries/tokenQueries';
import { invalidateByPrefix } from '$lib/server/cache/memoryCache';
import { getAllAppSettings, setAppSetting } from '$lib/server/queries/appSettingQueries';
import { getUserProfileByUserId } from '$lib/server/queries/userQueries';
// Settings audit is intentionally inline — no domain event needed for admin config changes
import { logAuditEvent } from '$lib/server/services/auditService';
import { readFormString, readOptionalInt } from '$lib/server/utils/formHelpers';
import type { TransactionType } from '$lib/types/transaction';
import type { Actions, PageServerLoad } from './$types';

async function isSuperAdmin(userId: string): Promise<boolean> {
	const profile = await getUserProfileByUserId(userId);
	return profile?.role === 'super_admin';
}

const TX_TYPES: TransactionType[] = [
	'send',
	'receive',
	'swap',
	'stake',
	'unstake',
	'withdrawal',
	'deposit'
];

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(303, '/login');
	if (!(await isSuperAdmin(locals.user.id))) throw redirect(303, '/admin');

	const [approvalRules, feeSchedules, stakeOptions, stakedTotals, tokenSymbols, appSettings] = await Promise.all([
		getAllApprovalRules(),
		getAllFeeScheduleEntries(),
		getAllStakeOptions(),
		getTotalStakedByToken(),
		getAllSupportedTokenSymbols(),
		getAllAppSettings()
	]);
	return {
		appSettings,
		approvalRules: approvalRules.map((r) => ({
			id: r.id,
			name: r.name,
			description: r.description,
			txType: r.txType,
			minAmountUSD: r.minAmountUSD,
			kycTierBelow: r.kycTierBelow,
			newUserDays: r.newUserDays,
			enabled: r.enabled
		})),
		feeSchedules,
		stakeOptions: stakeOptions.map((o) => ({
			id: o.id,
			token: o.token,
			apy: o.apy,
			grossAPY: o.grossAPY,
			commission: o.commission,
			minStake: o.minStake,
			lockPeriod: o.lockPeriod,
			available: o.available
		})),
		stakedTotals: stakedTotals.map((t) => ({
			token: t.token,
			totalAmount: t.totalAmount,
			totalUSD: t.totalUSD,
			positionCount: t.positionCount
		})),
		tokenSymbols: tokenSymbols.map((t) => t.symbol)
	};
};

export const actions: Actions = {
	toggleApprovalRule: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		const enabled = readFormString(form, 'enabled') === 'true';
		if (!id) return fail(400, { error: 'Rule id required' });

		await toggleApprovalRule(id, enabled);
		await logAuditEvent(
			locals.user.id,
			'approval-rule.toggle',
			'approval-rule',
			id,
			{ enabled },
			getClientAddress()
		);
		return { success: true };
	},

	createApprovalRule: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();

		const name = readFormString(form, 'name');
		if (!name) return fail(400, { error: 'Name is required' });

		const description = readFormString(form, 'description');
		const txTypeRaw = readFormString(form, 'txType');
		const txType = TX_TYPES.includes(txTypeRaw as TransactionType)
			? (txTypeRaw as TransactionType)
			: null;
		const minAmountRaw = readFormString(form, 'minAmountUSD');
		const minAmountUSD = minAmountRaw && Number.isFinite(Number(minAmountRaw))
			? minAmountRaw
			: null;
		const kycTierBelow = readOptionalInt(form, 'kycTierBelow');
		const newUserDays = readOptionalInt(form, 'newUserDays');
		const enabled = readFormString(form, 'enabled') !== 'false';

		if (!txType && minAmountUSD === null && kycTierBelow === null && newUserDays === null) {
			return fail(400, { error: 'Provide at least one condition' });
		}

		const row = await createApprovalRule({
			name,
			description,
			txType,
			minAmountUSD,
			kycTierBelow,
			newUserDays,
			enabled
		});
		await logAuditEvent(
			locals.user.id,
			'approval-rule.create',
			'approval-rule',
			row.id,
			{ name, txType, minAmountUSD, kycTierBelow, newUserDays, enabled },
			getClientAddress()
		);
		return { success: true, id: row.id };
	},

	deleteApprovalRule: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		if (!id) return fail(400, { error: 'Rule id required' });

		await deleteApprovalRule(id);
		await logAuditEvent(
			locals.user.id,
			'approval-rule.delete',
			'approval-rule',
			id,
			null,
			getClientAddress()
		);
		return { success: true };
	},

	updateFee: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();
		const type = readFormString(form, 'type');
		const percent = readFormString(form, 'percent');
		const minUSD = readFormString(form, 'minUSD');
		const maxUSD = readFormString(form, 'maxUSD');
		const enabled = readFormString(form, 'enabled') === 'true';

		if (!type) return fail(400, { error: 'Fee type is required' });

		await updateFeeScheduleEntry(type, { percent, minUSD, maxUSD, enabled });

		// Clear the cached schedule so the new rate takes effect immediately
		invalidateByPrefix('feeSchedule:');

		await logAuditEvent(
			locals.user.id,
			'fee-schedule.update',
			'settings',
			null,
			{ type, percent, minUSD, maxUSD, enabled },
			getClientAddress()
		);
		return { success: true };
	},

	addStakeOption: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();

		const token = readFormString(form, 'token');
		const grossAPY = readFormString(form, 'grossAPY');
		const commission = readFormString(form, 'commission') || '10';
		const minStake = readFormString(form, 'minStake');
		const lockPeriod = readFormString(form, 'lockPeriod') || 'Flexible';

		if (!token || !grossAPY || !minStake) {
			return fail(400, { error: 'Token, APY, and minimum stake are required' });
		}

		const gross = parseFloat(grossAPY);
		const comm = parseFloat(commission);
		if (!Number.isFinite(gross) || gross <= 0 || !Number.isFinite(comm) || comm < 0 || comm >= 100) {
			return fail(400, { error: 'Invalid APY or commission' });
		}

		const displayAPY = (gross * (1 - comm / 100)).toFixed(4);

		await createStakeOption({
			token,
			apy: displayAPY,
			grossAPY,
			commission,
			minStake,
			lockPeriod,
			available: true
		});

		await logAuditEvent(
			locals.user.id,
			'stake-option.create',
			'settings',
			null,
			{ token, grossAPY, commission, displayAPY, lockPeriod },
			getClientAddress()
		);

		return { success: true };
	},

	updateStakeOption: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();

		const id = readFormString(form, 'id');
		const grossAPY = readFormString(form, 'grossAPY');
		const commission = readFormString(form, 'commission');
		const minStake = readFormString(form, 'minStake');
		const lockPeriod = readFormString(form, 'lockPeriod');
		const available = readFormString(form, 'available') === 'true';

		if (!id) return fail(400, { error: 'Option id required' });

		const data: {
			apy?: string;
			grossAPY?: string;
			commission?: string;
			minStake?: string;
			lockPeriod?: string;
			available: boolean;
		} = { available };

		if (grossAPY && commission) {
			const gross = parseFloat(grossAPY);
			const comm = parseFloat(commission);
			if (!Number.isFinite(gross) || gross <= 0 || !Number.isFinite(comm) || comm < 0 || comm >= 100) {
				return fail(400, { error: 'Invalid APY or commission' });
			}
			data.apy = (gross * (1 - comm / 100)).toFixed(4);
			data.grossAPY = grossAPY;
			data.commission = commission;
		}
		if (minStake) data.minStake = minStake;
		if (lockPeriod) data.lockPeriod = lockPeriod;

		await updateStakeOption(id, data);

		await logAuditEvent(
			locals.user.id,
			'stake-option.update',
			'settings',
			id,
			data,
			getClientAddress()
		);

		return { success: true };
	},

	deleteStakeOption: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();
		const id = readFormString(form, 'id');
		if (!id) return fail(400, { error: 'Option id required' });

		await deleteStakeOption(id);

		await logAuditEvent(
			locals.user.id,
			'stake-option.delete',
			'settings',
			id,
			null,
			getClientAddress()
		);

		return { success: true };
	},

	toggleAppSetting: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });
		const form = await request.formData();
		const key = readFormString(form, 'key');
		const value = readFormString(form, 'value');
		if (!key) return fail(400, { error: 'Setting key required' });

		await setAppSetting(key, value);

		await logAuditEvent(
			locals.user.id,
			'settings.update',
			'setting',
			key,
			{ key, value },
			getClientAddress()
		);

		return { success: true };
	},

	addEscrowProvider: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });

		const form = await request.formData();
		const name = readFormString(form, 'name');
		if (!name) return fail(400, { error: 'Provider name is required' });

		const existing = await getAllAppSettings();
		const providers: string[] = JSON.parse(existing['escrow_providers'] ?? '[]');

		if (providers.includes(name)) {
			return fail(400, { error: 'Provider already exists' });
		}

		providers.push(name);
		await setAppSetting(
			'escrow_providers',
			JSON.stringify(providers),
			'Escrow provider names for admin transaction creation'
		);

		await logAuditEvent(
			locals.user.id,
			'escrow-provider.add',
			'setting',
			'escrow_providers',
			{ added: name, total: providers.length },
			getClientAddress()
		);

		return { success: true };
	},

	removeEscrowProvider: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		if (!(await isSuperAdmin(locals.user.id))) return fail(403, { error: 'Super admin access required' });

		const form = await request.formData();
		const name = readFormString(form, 'name');
		if (!name) return fail(400, { error: 'Provider name is required' });

		const existing = await getAllAppSettings();
		const providers: string[] = JSON.parse(existing['escrow_providers'] ?? '[]');
		const filtered = providers.filter((p) => p !== name);

		await setAppSetting('escrow_providers', JSON.stringify(filtered));

		await logAuditEvent(
			locals.user.id,
			'escrow-provider.remove',
			'setting',
			'escrow_providers',
			{ removed: name, total: filtered.length },
			getClientAddress()
		);

		return { success: true };
	}
};
