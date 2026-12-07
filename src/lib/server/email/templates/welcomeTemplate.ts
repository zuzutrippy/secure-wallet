// src/lib/server/email/templates/welcomeTemplate.ts
import { emailLayout } from '../layout';
import { PUBLIC_APP_NAME } from '$env/static/public';

export interface WelcomeEmailData {
	name: string;
	appUrl: string;
}

export function renderWelcomeEmail(data: WelcomeEmailData): string {
	const first = data.name.split(' ')[0];
	return emailLayout(
		`Welcome, ${first}`,
		`<p>Your ${PUBLIC_APP_NAME || 'App Name'}. account has been created and is pending review.</p>
     <p>You'll receive an email once your account has been approved.</p>
     <p>In the meantime, you can explore the platform with limited access.</p>
     <p><a href="${data.appUrl}/dashboard" style="color:#0284c7;text-decoration:none;font-weight:600;">Go to Dashboard &rarr;</a></p>`
	);
}