// src/lib/server/services/kycService.ts
import {
	markKycRejected,
	markKycSubmitted,
	markKycVerified
} from '$lib/server/queries/kycQueries';
import {
	createUserNotification,
	logAuditEvent
} from '$lib/server/services/auditService';
import { sendKycStatusEmail } from '$lib/server/services/emailService';

export async function submitKycForReview(userId: string, ipAddress: string | null) {
	await markKycSubmitted(userId);
	await createUserNotification(
		userId,
		'system',
		'KYC Submitted',
		'Your verification is under review.'
	);
	sendKycStatusEmail(userId, 'pending').catch(() => {});
	await logAuditEvent(userId, 'kyc.submit', 'kyc', userId, null, ipAddress);
}

export async function approveKycVerification(
	userId: string,
	tier: number,
	adminId: string,
	ipAddress: string | null
) {
	await markKycVerified(userId, tier);
	await createUserNotification(
		userId,
		'system',
		'KYC Approved',
		`Your identity verification has been approved. You are now Tier ${tier}.`
	);
	sendKycStatusEmail(userId, 'verified', tier).catch(() => {});
	await logAuditEvent(adminId, 'kyc.approve', 'kyc', userId, { tier }, ipAddress);
}

export async function rejectKycVerification(
	userId: string,
	reason: string,
	adminId: string,
	ipAddress: string | null
) {
	await markKycRejected(userId);
	await createUserNotification(
		userId,
		'system',
		'KYC Rejected',
		`Your KYC submission was rejected: ${reason}`
	);
	sendKycStatusEmail(userId, 'rejected', undefined, reason).catch(() => {});
	await logAuditEvent(adminId, 'kyc.reject', 'kyc', userId, { reason }, ipAddress);
}
