// src/lib/server/email/templates/bankAccountTemplate.ts
import { emailLayout } from '../layout';
import { PUBLIC_APP_NAME } from '$env/static/public';

const APP_NAME = PUBLIC_APP_NAME || 'App Name';

export type BankAccountEmailStatus = 'pending' | 'approved' | 'rejected';

export interface BankAccountEmailData {
	status: BankAccountEmailStatus;
	bankName: string;
	last4: string;
	reason?: string;
	appUrl: string;
}

export function getBankAccountEmailSubject(status: BankAccountEmailStatus): string {
	switch (status) {
		case 'pending':
			return `Payment method submitted for review — ${APP_NAME}.`;
		case 'approved':
			return `Payment method approved — ${APP_NAME}.`;
		case 'rejected':
			return `Payment method not approved — ${APP_NAME}.`;
	}
}

export function renderBankAccountStatusEmail(data: BankAccountEmailData): string {
	const label = `${data.bankName} ****${data.last4}`;

	if (data.status === 'pending') {
		return emailLayout(
			'Payment Method Submitted',
			`<p>We've received your new payment method:</p>
       <p style="font-family:'JetBrains Mono',monospace;background:#f1f5f9;padding:12px 16px;border-radius:8px;color:#0f172a;font-size:13px;margin:12px 0;">${label}</p>
       <p>It's now under review. You'll receive another email once it has been approved or if we need additional information.</p>
       <p><a href="${data.appUrl}/bank-withdrawals" style="color:#0284c7;text-decoration:none;font-weight:600;">View bank accounts &rarr;</a></p>`
		);
	}

	if (data.status === 'approved') {
		return emailLayout(
			'Payment Method Approved',
			`<p>Good news — your payment method has been approved:</p>
       <p style="font-family:'JetBrains Mono',monospace;background:#f1f5f9;padding:12px 16px;border-radius:8px;color:#0f172a;font-size:13px;margin:12px 0;">${label}</p>
       <p>It's now available for withdrawals.</p>
       <p><a href="${data.appUrl}/bank-withdrawals" style="color:#0284c7;text-decoration:none;font-weight:600;">Make a withdrawal &rarr;</a></p>`
		);
	}

	return emailLayout(
		'Payment Method Not Approved',
		`<p>Unfortunately your payment method was not approved:</p>
     <p style="font-family:'JetBrains Mono',monospace;background:#f1f5f9;padding:12px 16px;border-radius:8px;color:#0f172a;font-size:13px;margin:12px 0;">${label}</p>
     ${data.reason ? `<p style="color:#64748b;"><strong style="color:#0f172a;">Reason:</strong> ${data.reason}</p>` : ''}
     <p>You can submit a different payment method from your account.</p>
     <p><a href="${data.appUrl}/bank-withdrawals" style="color:#0284c7;text-decoration:none;font-weight:600;">Manage payment methods &rarr;</a></p>`
	);
}