import { ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';

export const PINCODE_REGEX = /^\d{6}$/;
export const SHOP_ACT_REGEX = /^[A-Za-z0-9/\- ]{5,30}$/;
export const FSSAI_REGEX = /^\d{14}$/;
export const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidShopActLicence(value: string): boolean {
  return SHOP_ACT_REGEX.test(value.trim());
}

export function isValidFssaiNumber(value: string): boolean {
  return FSSAI_REGEX.test(value.trim());
}

export function getTodayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

export function isFutureDateInIndia(dateStr: string, todayIndia = getTodayInIndia()): boolean {
  if (!isValidCalendarDate(dateStr)) {
    return false;
  }
  return dateStr > todayIndia;
}

export function parseIsoDateToUtcMidnight(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function formatUtcDateOnly(date: Date | null): string | null {
  if (!date) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

export function maskLicenceNumber(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) {
    return '****';
  }
  return `${'*'.repeat(trimmed.length - 4)}${trimmed.slice(-4)}`;
}

@ValidatorConstraint({ name: 'isFutureIndiaDate', async: false })
export class IsFutureIndiaDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isFutureDateInIndia(value);
  }

  defaultMessage(): string {
    return 'date must be a valid YYYY-MM-DD date in the future (Asia/Kolkata)';
  }
}
