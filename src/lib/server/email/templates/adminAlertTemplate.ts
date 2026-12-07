// src/lib/server/email/templates/adminAlertTemplate.ts
import { emailLayout } from '../layout';

export interface AdminAlertEmailData {
	userName: string;
	txType: string;
	amountUSD: number;
	txId: string;
	appUrl: string;
}

export function renderAdminAlertEmail(data: AdminAlertEmailData): string {
	const amount = data.amountUSD.toLocaleString('en-US', { minimumFractionDigits: 2 });
	return emailLayout(
		'Transaction Awaiting Review',
		`<p><strong style="color:#0f172a;">${data.userName}</strong> submitted a ${data.txType} of <strong style="color:#0f172a;">$${amount}</strong> that requires admin review.</p>
     <p><a href="${data.appUrl}/admin/transactions" style="color:#0284c7;text-decoration:none;font-weight:600;">Review now &rarr;</a></p>
     <p style="font-size:12px;color:#64748b;">Transaction ID: <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:11px;color:#475569;">${data.txId}</code></p>`
	);
}