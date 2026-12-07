// src/lib/server/email/templates/securityAlertTemplate.ts
import { emailLayout } from '../layout';

export interface SecurityAlertEmailData {
	action: string;
	ipAddress: string | null;
}

export function renderSecurityAlertEmail(data: SecurityAlertEmailData): string {
	const ipText = data.ipAddress ? ` from IP <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:12px;color:#475569;">${data.ipAddress}</code>` : '';
	return emailLayout(
		'Security alert',
		`<p>We detected a ${data.action} on your account${ipText}.</p>
     <p>If this wasn't you, please secure your account and contact support immediately.</p>`
	);
}