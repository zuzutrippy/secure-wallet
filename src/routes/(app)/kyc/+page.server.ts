// src/routes/(app)/kyc/+page.server.ts
import { fail } from '@sveltejs/kit';
import {
	getAllKycTiers,
	getKycRecordByUserId,
	saveKycDocumentUpload,
	createKycRecord,
	saveKycPaymentMethod,
	updateKycPersonalInfo
} from '$lib/server/queries/kycQueries';
import { getAppSetting } from '$lib/server/queries/appSettingQueries';
import { submitKycForReview } from '$lib/server/services/kycService';
import { getUserNameById } from '$lib/server/queries/userQueries';
import { validateDocument } from '$lib/server/utils/validateDocument';
import {
	generateUserDir,
	getNextVersion,
	uploadDocument as storeDocument
} from '$lib/server/providers/storageProvider';
import type { Actions, PageServerLoad } from './$types';

type DocColumns = {
	status: 'docIdFront' | 'docIdBack' | 'docSelfie' | 'docProofOfAddress' | 'docBankStatement';
	key: 'docIdFrontKey' | 'docIdBackKey' | 'docSelfieKey' | 'docProofOfAddressKey' | 'docBankStatementKey';
};

const DOC_COLUMNS: Record<string, DocColumns> = {
	idFront: { status: 'docIdFront', key: 'docIdFrontKey' },
	idBack: { status: 'docIdBack', key: 'docIdBackKey' },
	selfie: { status: 'docSelfie', key: 'docSelfieKey' },
	proofOfAddress: { status: 'docProofOfAddress', key: 'docProofOfAddressKey' },
	bankStatement: { status: 'docBankStatement', key: 'docBankStatementKey' }
};

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;

	const [record, tiers, tier3Setting] = await Promise.all([
		getKycRecordByUserId(userId),
		getAllKycTiers(),
		getAppSetting('kyc_tier3_enabled')
	]);

	const tier3Enabled = tier3Setting === 'true';

	return {
		kyc: record
			? {
					currentTier: record.currentTier,
					status: record.status,
					submittedAt: record.submittedAt?.toISOString() ?? null,
					verifiedAt: record.verifiedAt?.toISOString() ?? null,
					documents: {
						idFront: record.docIdFront,
						idFrontKey: record.docIdFrontKey ?? null,
						idBack: record.docIdBack,
						idBackKey: record.docIdBackKey ?? null,
						selfie: record.docSelfie,
						selfieKey: record.docSelfieKey ?? null,
						proofOfAddress: record.docProofOfAddress,
						proofOfAddressKey: record.docProofOfAddressKey ?? null,
						bankStatement: record.docBankStatement,
						bankStatementKey: record.docBankStatementKey ?? null
					},
					personalInfo: {
						fullName: record.fullName ?? '',
						dateOfBirth: record.dateOfBirth ?? '',
						nationality: record.nationality ?? '',
						address: record.address ?? '',
						completed: record.personalInfoCompleted
					},
					paymentMethod: {
						bankName: record.paymentBankName ?? '',
						cardHolder: record.paymentCardHolder ?? '',
						cardNumber: record.paymentCardNumber ?? '',
						completed: !!(record.paymentBankName && record.paymentCardHolder && record.paymentCardNumber)
					}
				}
			: null,
		tiers: tiers.map((t) => ({
			tier: t.tier,
			name: t.name,
			requirements: t.requirements,
			limits: t.limits as Record<string, unknown>
		})),
		tier3Enabled
	};
};

export const actions: Actions = {
	submitPersonalInfo: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const fullName = (form.get('fullName') as string | null)?.trim() ?? '';
		const dateOfBirth = (form.get('dateOfBirth') as string | null)?.trim() ?? '';
		const nationality = (form.get('nationality') as string | null)?.trim() ?? '';
		const address = (form.get('address') as string | null)?.trim() ?? '';

		if (!fullName || !dateOfBirth || !nationality || !address) {
			return fail(400, { error: 'All personal information fields are required' });
		}

		await updateKycPersonalInfo(userId, { fullName, dateOfBirth, nationality, address });

		return { success: true };
	},

	uploadDocument: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const file = form.get('file') as File | null;
		const docType = (form.get('docType') as string | null)?.trim() ?? '';

		if (!file || file.size === 0) {
			return fail(400, { error: 'No file selected' });
		}
		if (!docType || !DOC_COLUMNS[docType]) {
			return fail(400, { error: 'Invalid document type' });
		}

		const validation = await validateDocument(file);
		if (!validation.valid) {
			return fail(400, { error: validation.error });
		}

		const userName = (await getUserNameById(userId)) ?? 'unknown';
		const userDir = generateUserDir(userName, userId);
		const version = await getNextVersion(userDir, docType);

		const buffer = Buffer.from(await file.arrayBuffer());
		const result = await storeDocument(userId, userDir, docType, buffer, validation.ext!, version);
		if (!result.success) {
			return fail(500, { error: result.error ?? 'Failed to upload document' });
		}

		const cols = DOC_COLUMNS[docType];
		await createKycRecord(userId);
		await saveKycDocumentUpload(userId, cols.status, cols.key, result.fileKey!);

		return { success: true, docType };
	},

	submitForReview: async ({ locals, getClientAddress }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		await submitKycForReview(locals.user.id, getClientAddress());
		return { success: true };
	},

	submitPaymentMethod: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Not authenticated' });
		const userId = locals.user.id;

		const form = await request.formData();
		const bankName = (form.get('bankName') as string | null)?.trim() ?? '';
		const cardHolder = (form.get('cardHolder') as string | null)?.trim() ?? '';
		const cardNumber = (form.get('cardNumber') as string | null)?.trim() ?? '';

		if (!bankName || !cardHolder || !cardNumber) {
			return fail(400, { error: 'All payment method fields are required' });
		}

		const record = await getKycRecordByUserId(userId);
		if (!record) return fail(400, { error: 'Please complete basic verification first' });
		if (record.currentTier < 2) return fail(400, { error: 'Please complete Tier 2 verification first' });

		await saveKycPaymentMethod(userId, { bankName, cardHolder, cardNumber });
		return { success: true };
	}
};
