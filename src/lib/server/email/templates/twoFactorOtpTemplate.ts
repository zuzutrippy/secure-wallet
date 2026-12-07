// src/lib/server/email/templates/twoFactorOtpTemplate.ts
import { emailLayout } from '../layout';

export interface TwoFactorOtpEmailData {
	otp: string;
}

export function renderTwoFactorOtpEmail(data: TwoFactorOtpEmailData): string {
	return emailLayout(
		'Verification Code',
		`<p>Use the code below to complete your sign-in. This code expires in 5 minutes.</p>
     <div style="text-align:center;margin:32px 0;">
       <span style="font-family:'JetBrains Mono',monospace;font-size:32px;font-weight:700;color:#0ea5e9;letter-spacing:8px;background:#f0f9ff;padding:16px 32px;border-radius:12px;border:1px solid #bae6fd;display:inline-block;">${data.otp}</span>
     </div>
     <p style="font-size:12px;color:#64748b;">If you didn't request this code, someone may be trying to access your account. Please change your password immediately.</p>`
	);
}