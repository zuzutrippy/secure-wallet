// src/lib/server/email/templates/kycStatusTemplate.ts
import { emailLayout } from '../layout';

export type KycStatusEmailStatus = 'verified' | 'rejected' | 'pending';

export interface KycStatusEmailData {
	status: KycStatusEmailStatus;
	tier?: number;
	reason?: string;
}

const TITLES: Record<KycStatusEmailStatus, string> = {
	verified: 'KYC Approved',
	rejected: 'KYC Rejected',
	pending: 'KYC Under Review'
};

export function renderKycStatusEmail(data: KycStatusEmailData): string {
	const title = TITLES[data.status];
	const body =
		data.status === 'verified'
			? `<p>Your identity verification has been approved. You are now <strong style="color:#0f172a;">Tier ${data.tier ?? '?'}</strong>.</p>`
			: data.status === 'rejected'
				? `<p>Your KYC submission was rejected.</p>${data.reason ? `<p style="color:#d97706;"><strong>Reason:</strong> ${data.reason}</p>` : ''}`
				: `<p>Your KYC submission is being reviewed. You'll hear back within 24–48 hours.</p>`;
	return emailLayout(title, body);
}

export function getKycStatusEmailSubject(status: KycStatusEmailStatus): string {
	return TITLES[status];
}