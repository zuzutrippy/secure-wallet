// src/lib/server/email/templates/withdrawalOtpTemplate.ts
import { emailLayout } from '../layout';

export function renderWithdrawalOtpEmail(code: string, amount: string, currency: string): string {
	return emailLayout(
		'Withdrawal Verification',
		`<p>You've requested a withdrawal of <strong style="color:#0f172a;">${amount} ${currency}</strong> to your bank account. Enter the code below to confirm:</p>
     <div style="text-align:center;margin:32px 0;">
       <span style="font-family:'JetBrains Mono',monospace;font-size:32px;font-weight:700;color:#0ea5e9;letter-spacing:8px;background:#f0f9ff;padding:16px 32px;border-radius:12px;border:1px solid #bae6fd;display:inline-block;">${code}</span>
     </div>
     <p style="font-size:12px;color:#64748b;">This code expires in 5 minutes. If you didn't request this withdrawal, please secure your account immediately.</p>`
	);
}