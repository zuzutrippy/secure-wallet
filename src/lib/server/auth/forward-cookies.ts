import type { Cookies } from '@sveltejs/kit';
import type { CookieSerializeOptions } from 'cookie';

export function forwardSetCookies(response: Response, cookies: Cookies) {
	for (const raw of response.headers.getSetCookie()) {
		const parts = raw.split(';').map((p) => p.trim());
		const [namePair, ...attrs] = parts;
		const eq = namePair.indexOf('=');
		if (eq < 0) continue;
		const name = namePair.slice(0, eq);
		const value = decodeURIComponent(namePair.slice(eq + 1));
		const opts: CookieSerializeOptions & { path: string } = { path: '/' };
		for (const attr of attrs) {
			const [k, v] = attr.split('=');
			const key = k.toLowerCase();
			if (key === 'path') opts.path = v ?? '/';
			else if (key === 'domain') opts.domain = v;
			else if (key === 'max-age') opts.maxAge = parseInt(v, 10);
			else if (key === 'expires') opts.expires = new Date(v);
			else if (key === 'samesite') opts.sameSite = (v?.toLowerCase() ?? 'lax') as 'lax' | 'strict' | 'none';
			else if (key === 'secure') opts.secure = true;
			else if (key === 'httponly') opts.httpOnly = true;
		}
		cookies.set(name, value, opts);
	}
}
