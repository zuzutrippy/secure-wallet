// src/lib/server/email/templates/ticketReplyTemplate.ts
import { emailLayout } from '../layout';

export interface TicketReplyEmailData {
	ticketId: string;
	messageSnippet: string;
	appUrl: string;
}

export function renderTicketReplyEmail(data: TicketReplyEmailData): string {
	return emailLayout(
		`Reply on ticket #${data.ticketId}`,
		`<p>Our support team replied to your ticket:</p>
     <blockquote style="border-left:3px solid #0ea5e9;margin:16px 0;padding:12px 16px;color:#475569;background:#f8fafc;border-radius:0 8px 8px 0;">${data.messageSnippet.replace(/\n/g, '<br/>')}</blockquote>
     <p><a href="${data.appUrl}/support?id=${data.ticketId}" style="color:#0284c7;text-decoration:none;font-weight:600;">View ticket &rarr;</a></p>`
	);
}