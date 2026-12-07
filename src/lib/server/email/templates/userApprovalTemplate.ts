// src/lib/server/email/templates/userApprovalTemplate.ts
import { emailLayout } from '../layout';
import { PUBLIC_APP_NAME } from '$env/static/public';

export interface UserApprovalEmailData {
	name: string;
	appUrl: string;
}

export function renderUserApprovalEmail(data: UserApprovalEmailData): string {
	const first = data.name.split(' ')[0];
	return emailLayout(
		`Account Approved`,
		`<p>Great news, ${first}! Your ${PUBLIC_APP_NAME || 'App Name'}. account has been approved.</p>
     <p>You now have full access to the platform. Complete your KYC verification to unlock all features.</p>
     <p><a href="${data.appUrl}/dashboard" style="color:#0284c7;text-decoration:none;font-weight:600;">Go to Dashboard &rarr;</a></p>`
	);
}