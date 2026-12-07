// src/lib/server/utils/formHelpers.ts

/**
 * Read a string from FormData with cast + trim + fallback.
 * Replaces the repeated (form.get(key) as string | null)?.trim() ?? '' pattern.
 */
export function readFormString(form: FormData, key: string): string {
	return (form.get(key) as string | null)?.trim() ?? '';
}

/**
 * Read an optional string — returns null if empty after trim.
 */
export function readOptionalString(form: FormData, key: string): string | null {
	const raw = readFormString(form, key);
	return raw.length === 0 ? null : raw;
}

/**
 * Read an optional integer — returns null if empty or not a valid number.
 */
export function readOptionalInt(form: FormData, key: string): number | null {
	const raw = readFormString(form, key);
	if (raw.length === 0) return null;
	const n = Number(raw);
	return Number.isFinite(n) ? Math.trunc(n) : null;
}

/**
 * Read a positive number — returns null if empty, not finite, or <= 0.
 */
export function readPositiveNumber(form: FormData, key: string): number | null {
	const raw = readFormString(form, key);
	if (raw.length === 0) return null;
	const n = Number(raw);
	return Number.isFinite(n) && n > 0 ? n : null;
}
