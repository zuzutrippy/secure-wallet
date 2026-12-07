// src/lib/utils/sessionUtils.ts

/**
 * Parse a raw user agent string into a human-readable device label.
 * Used by the Active Sessions card on security pages.
 */
export function parseUserAgent(ua: string): string {
	if (!ua || ua === 'Unknown' || ua === 'Unknown device') return 'Unknown device';

	let browser = 'Browser';
	if (ua.includes('Edg/')) browser = 'Edge';
	else if (ua.includes('Chrome/')) browser = 'Chrome';
	else if (ua.includes('Firefox/')) browser = 'Firefox';
	else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Safari';

	let os = '';
	if (ua.includes('Mac OS')) os = ' on Mac';
	else if (ua.includes('Windows')) os = ' on Windows';
	else if (ua.includes('Linux')) os = ' on Linux';
	else if (ua.includes('iPhone') || ua.includes('iPad')) os = ' on iOS';
	else if (ua.includes('Android')) os = ' on Android';

	return `${browser}${os}`;
}

/**
 * Format a session timestamp for display.
 */
export function formatSessionDate(iso: string): string {
	return new Date(iso).toLocaleString('en-US', {
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	});
}