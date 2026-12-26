import { env } from '@/core/config/env';

/**
 * Formats integer paise to an Indian Rupee string (e.g. 6000 -> "₹60.00").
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
 * Computes integer discount percentage when pricePaise < mrpPaise, else 0.
 */
export function getDiscountPercent(pricePaise: number, mrpPaise: number): number {
  if (mrpPaise <= 0 || pricePaise >= mrpPaise) {
    return 0;
  }
  return Math.round(((mrpPaise - pricePaise) * 100) / mrpPaise);
}

/**
 * Resolves a backend relative media path (e.g. "/api/v1/media/products/:id/thumb?v=1")
 * to an absolute URL using env.apiBaseUrl's origin.
 */
export function resolveMediaUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) {
    return null;
  }
  const originMatch = /^(https?:\/\/[^/]+)/i.exec(env.apiBaseUrl);
  if (!originMatch) {
    return relativePath;
  }
  const normalized = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${originMatch[1]}${normalized}`;
}
