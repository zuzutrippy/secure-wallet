// src/lib/server/utils/otpHelpers.ts
import { getCacheValue, setCacheValue } from '$lib/server/cache/memoryCache';

const OTP_TTL = 300;

export function generateOtp(userId: string, action: string): string {
	const code = String(Math.floor(100000 + Math.random() * 900000));
	setCacheValue(`otp:${action}:${userId}`, code, OTP_TTL);
	return code;
}

export function verifyOtp(userId: string, action: string, code: string): boolean {
	const stored = getCacheValue<string>(`otp:${action}:${userId}`);
	if (!stored || stored !== code) return false;
	setCacheValue(`otp:${action}:${userId}`, '', 1);
	return true;
}
