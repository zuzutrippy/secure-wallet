// src/lib/server/email/templates/emailVerificationTemplate.ts
import { emailLayout } from '../layout';

export interface EmailVerificationEmailData {
	verifyUrl: string;
}

export function renderEmailVerificationEmail(data: EmailVerificationEmailData): string {
	return emailLayout(
		'Verify Your Email',
		`<p>Click the button below to verify your new email address. This link expires in 1 hour.</p>
     <p style="margin:24px 0;text-align:center;">
       <a href="${data.verifyUrl}"
          style="display:inline-block;background:#0ea5e9;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
         Verify Email
       </a>
     </p>
     <p style="font-size:12px;color:#64748b;">If you didn't request this change, please contact support immediately.</p>`
	);
}