// src/lib/server/email/layout.ts
import { PUBLIC_APP_NAME } from '$env/static/public';

export function emailLayout(title: string, body: string): string {
	return `
  <div style="background:#f8fafc;padding:32px 0;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:24px;">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
        <span style="font-size:16px;font-weight:700;color:#0f172a;letter-spacing:-0.01em;">${PUBLIC_APP_NAME || 'App Name'}<span style="color:#0f172a;">.</span></span>
      </div>
      <h1 style="font-size:22px;font-weight:700;color:#0f172a;margin:0 0 16px 0;letter-spacing:-0.01em;">${title}</h1>
      <div style="font-size:14px;line-height:1.6;color:#475569;">${body}</div>
      <hr style="border:none;border-top:1px solid #f1f5f9;margin:24px 0;" />
      <p style="font-size:11px;color:#94a3b8;margin:0;line-height:1.5;">
        You received this because you have email notifications enabled.<br/>
        Update preferences in your account settings.
      </p>
    </div>
  </div>`;
}