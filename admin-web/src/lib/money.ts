import { API_BASE_URL } from './constants';

/**
 * Formats integer paise to an Indian Rupee string (e.g. 6000 -> "₹60.00", 6050 -> "₹60.50").
 */
export function formatPaiseToRupees(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}₹${rupees.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
}

/**
 * Converts integer paise to a plain editable decimal string without currency symbol (e.g. 6050 -> "60.50").
 */
export function paiseToEditableRupees(paise: number): string {
  const safe = Math.trunc(paise);
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
}

/**
 * Parses a rupee string (e.g. "60", "60.5", "60.50") into integer paise without floating-point math.
 * Returns null if invalid or negative.
 */
export function parseRupeesToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ''] = trimmed.split('.');
  const whole = Number.parseInt(wholePart, 10);
  const paisePart = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  const total = whole * 100 + paisePart;
  if (!Number.isSafeInteger(total)) {
    return null;
  }
  return total;
}

/**
 * Resolves a backend relative media path (e.g. "/api/v1/media/products/:id/thumb?v=1")
 * to an absolute URL with an optional local cache-busting token.
 */
export function resolveMediaUrl(
  relativePath: string | null | undefined,
  cacheBump?: number,
): string | null {
  if (!relativePath) {
    return null;
  }
  const origin = new URL(API_BASE_URL).origin;
  const url = new URL(relativePath, origin);
  if (cacheBump !== undefined && cacheBump > 0) {
    url.searchParams.set('cb', String(cacheBump));
  }
  return url.toString();
}
