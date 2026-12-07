// src/lib/server/email/templates/passwordResetTemplate.ts
import { emailLayout } from '../layout';

export interface PasswordResetEmailData {
	resetUrl: string;
}

export function renderPasswordResetEmail(data: PasswordResetEmailData): string {
	return emailLayout(
		'Reset Your Password',
		`<p>We received a request to reset your password. Click the button below to choose a new one. This link expires in 1 hour.</p>
     <p style="margin:24px 0;">
       <a href="${data.resetUrl}"
          style="display:inline-block;background:#0ea5e9;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
         Reset Password
       </a>
     </p>
     <p style="font-size:12px;color:#64748b;">If you didn't request this, you can safely ignore this email — your password won't change.</p>`
	);
}