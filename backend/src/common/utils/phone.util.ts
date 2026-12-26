const INDIAN_PHONE_REGEX = /^(?:\+91|91)?([6-9]\d{9})$/;

/**
 * Normalizes an Indian mobile number to E.164 format (+91XXXXXXXXXX).
 * Accepts 10 digits starting 6-9, with optional +91 or 91 prefix.
 * Returns null if the input is invalid.
 */
export function normalizeIndianPhone(rawPhone: string): string | null {
  const trimmed = rawPhone.trim();
  const match = INDIAN_PHONE_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }
  return `+91${match[1]}`;
}

/**
 * Masks an E.164 Indian phone number as +91XXXXXX1234 for safe display and logging.
 */
export function maskPhone(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) {
    return '***';
  }
  return `${normalized.slice(0, 3)}XXXXXX${normalized.slice(-4)}`;
}
