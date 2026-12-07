// src/lib/utils/bankUtils.ts

/**
 * Format IBAN for display — uppercase, grouped in fours.
 * GB29NWBK60161331926819 → GB29 NWBK 6016 1331 9268 19
 */
export function formatIban(raw: string): string {
  const clean = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Strip formatting for storage/submission — uppercase, no spaces.
 * GB29 NWBK 6016 1331 9268 19 → GB29NWBK60161331926819
 */
export function normalizeIban(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/**
 * Basic IBAN structure validation.
 * Checks length (15-34), country code (2 letters), check digits (2 digits).
 * Does NOT do MOD 97 verification — that requires per-country rules.
 */
export function validateIban(raw: string): { valid: boolean; error?: string } {
  const clean = normalizeIban(raw);
  if (clean.length < 15 || clean.length > 34) {
    return { valid: false, error: 'IBAN must be between 15 and 34 characters' };
  }
  if (!/^[A-Z]{2}/.test(clean)) {
    return { valid: false, error: 'IBAN must start with a 2-letter country code' };
  }
  if (!/^[A-Z]{2}\d{2}/.test(clean)) {
    return { valid: false, error: 'IBAN must have 2 check digits after the country code' };
  }
  return { valid: true };
}

/**
 * Mask IBAN for display in history/summaries — show country code + last 4.
 * GB29NWBK60161331926819 → GB••••6819
 */
export function maskIban(iban: string): string {
  const clean = normalizeIban(iban);
  if (clean.length < 6) return '••••';
  return `${clean.slice(0, 2)}••••${clean.slice(-4)}`;
}

/**
 * Mask account number for display — show last 4 digits.
 * 12345678 → ••••5678
 */
export function maskAccountNumber(accountNumber: string): string {
  const clean = accountNumber.replace(/\s/g, '');
  if (clean.length <= 4) return clean;
  return `••••${clean.slice(-4)}`;
}
