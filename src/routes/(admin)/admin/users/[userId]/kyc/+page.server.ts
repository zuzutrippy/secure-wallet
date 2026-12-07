// src/routes/(admin)/admin/users/[userId]/kyc/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import { getUserNameById } from '$lib/server/queries/userQueries';
import {
	getAllKycTiers,
	getKycRecordByUserId,
	updateKycDocumentStatus
} from '$lib/server/queries/kycQueries';
import {
	approveKycVerification,
	rejectKycVerification
} from '$lib/server/services/kycService';
import { logAuditEvent } from '$lib/server/services/auditService';
import type { Actions, PageServerLoad } from './$types';

type KycDocumentColumn = 'docIdFront' | 'docIdBack' | 'docProofOfAddress' | 'docSelfie' | 'docBankStatement';
type KycDocumentStatusValue = 'not-uploaded' | 'uploaded' | 'verified' | 'rejected';

const VALID_DOCS: KycDocumentColumn[] = ['docIdFront', 'docIdBack', 'docSelfie', 'docProofOfAddress', 'docBankStatement'];
const VALID_DOC_STATUSES: KycDocumentStatusValue[] = [
	'not-uploaded',
	'uploaded',
	'verified',
	'rejected'
];

export const load: PageServerLoad = async ({ params }) => {
	const userId = params.userId;
	const userName = await getUserNameById(userId);
	if (!userName) redirect(303, '/admin/users');

	const [kyc, tiers] = await Promise.all([getKycRecordByUserId(userId), getAllKycTiers()]);

	return {
		userId,
		userName,
		kyc: kyc
			? {
					currentTier: kyc.currentTier,
					status: kyc.status,
					submittedAt: kyc.submittedAt?.toISOString() ?? null,
					verifiedAt: kyc.verifiedAt?.toISOString() ?? null,
					createdAt: kyc.createdAt.toISOString(),
					personalInfoCompleted: kyc.personalInfoCompleted,
					fullName: kyc.fullName,
					dateOfBirth: kyc.dateOfBirth,
					nationality: kyc.nationality,
					address: kyc.address,
					paymentBankName: kyc.paymentBankName ?? null,
					paymentCardHolder: kyc.paymentCardHolder ?? null,
					paymentCardNumber: kyc.paymentCardNumber ?? null,
					documents: {
						idFront: kyc.docIdFront,
						idFrontKey: kyc.docIdFrontKey ?? null,
						idBack: kyc.docIdBack,
						idBackKey: kyc.docIdBackKey ?? null,
						selfie: kyc.docSelfie,
						selfieKey: kyc.docSelfieKey ?? null,
						proofOfAddress: kyc.docProofOfAddress,
						proofOfAddressKey: kyc.docProofOfAddressKey ?? null,
						bankStatement: kyc.docBankStatement,
						bankStatementKey: kyc.docBankStatementKey ?? null
					}
				}
			: null,
		tiers: tiers.map((t) => ({ tier: t.tier, name: t.name }))
	};
};

function isDocColumn(value: string): value is KycDocumentColumn {
	return (VALID_DOCS as string[]).includes(value);
}

function isDocStatus(value: string): value is KycDocumentStatusValue {
	return (VALID_DOC_STATUSES as string[]).includes(value);
}

export const actions: Actions = {
	approveKyc: async ({ params, request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const tierRaw = (form.get('tier') as string | null)?.trim() ?? '2';
		const tier = Math.max(1, Math.min(3, Number.parseInt(tierRaw, 10) || 2));
		await approveKycVerification(params.userId, tier, locals.user.id, getClientAddress());
		return { success: true, message: 'KYC approved' };
	},

	rejectKyc: async ({ params, request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const reason = (form.get('reason') as string | null)?.trim() || 'No reason provided';
		await rejectKycVerification(params.userId, reason, locals.user.id, getClientAddress());
		return { success: true, message: 'KYC rejected' };
	},

	updateDocumentStatus: async ({ params, request, locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const form = await request.formData();
		const document = (form.get('document') as string | null)?.trim() ?? '';
		const status = (form.get('status') as string | null)?.trim() ?? '';

		if (!isDocColumn(document) || !isDocStatus(status)) {
			return fail(400, { error: 'Invalid document or status' });
		}

		await updateKycDocumentStatus(params.userId, document, status);
		await logAuditEvent(
			locals.user.id,
			'kyc.document.update',
			'kyc',
			params.userId,
			{ document, status },
			getClientAddress()
		);
		return { success: true };
	}
};
