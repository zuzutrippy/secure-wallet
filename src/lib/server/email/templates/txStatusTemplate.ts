// src/lib/server/email/templates/txStatusTemplate.ts
import { emailLayout } from '../layout';

export type TxStatusEmailStatus = 'approved' | 'rejected' | 'confirmed' | 'flagged';

export interface TxStatusEmailData {
	txId: string;
	status: TxStatusEmailStatus;
	reason?: string;
}

const TITLES: Record<TxStatusEmailStatus, string> = {
	approved: 'Transaction Approved',
	rejected: 'Transaction Rejected',
	confirmed: 'Transaction Confirmed',
	flagged: 'Transaction Flagged'
};

export function renderTxStatusEmail(data: TxStatusEmailData): string {
	const title = TITLES[data.status];
	const extra = data.reason ? `<p style="color:#d97706;"><strong>Reason:</strong> ${data.reason}</p>` : '';
	const body = `<p>Transaction <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:12px;color:#475569;">${data.txId.slice(0, 12)}&hellip;</code> is now <strong style="color:#0f172a;">${data.status}</strong>.</p>${extra}`;
	return emailLayout(title, body);
}

export function getTxStatusEmailSubject(status: TxStatusEmailStatus): string {
	return TITLES[status];
}