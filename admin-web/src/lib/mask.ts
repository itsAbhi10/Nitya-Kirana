const INDIAN_PHONE_REGEX = /^(?:\+91|91)?([6-9]\d{9})$/;
const ALREADY_MASKED_REGEX = /^\+91X{6}\d{4}$/;

export function isValidIndianPhone(rawPhone: string): boolean {
  return INDIAN_PHONE_REGEX.test(rawPhone.trim());
}

export function maskPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) {
    return '—';
  }
  const trimmed = phone.trim();
  if (ALREADY_MASKED_REGEX.test(trimmed)) {
    return trimmed;
  }
  const match = INDIAN_PHONE_REGEX.exec(trimmed);
  if (!match) {
    return trimmed.length >= 4 ? `+91XXXXXX${trimmed.slice(-4)}` : '***';
  }
  const normalized = `+91${match[1]}`;
  return `${normalized.slice(0, 3)}XXXXXX${normalized.slice(-4)}`;
}
