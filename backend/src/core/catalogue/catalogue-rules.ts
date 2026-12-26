import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

export const MIN_SHOP_ITEM_PRICE_PAISE = 1;
export const MAX_SHOP_ITEM_PRICE_PAISE = 10_000_000;
export const MAX_CUSTOM_PRODUCTS_PER_SHOP = 200;

export interface ProductImageUrls {
  thumb: string;
  medium: string;
}

/**
 * Escapes PostgreSQL LIKE/ILIKE wildcard characters (%, _, \) in user search strings.
 */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Enforces a maximum category tree depth of 2 (top-level -> sub-category).
 */
export function assertCategoryDepthAllowed(parent: { parentId: string | null } | null): void {
  if (parent && parent.parentId !== null) {
    throw new ConflictException({
      code: 'CATEGORY_DEPTH_EXCEEDED',
      message: 'Categories can only be nested up to 2 levels deep',
    });
  }
}

/**
 * Validates that shop item price and MRP are integer paise within allowed bounds
 * and that selling price does not exceed MRP.
 */
export function assertPriceWithinMrp(pricePaise: number, mrpPaise: number): void {
  if (
    !Number.isInteger(pricePaise) ||
    !Number.isInteger(mrpPaise) ||
    pricePaise < MIN_SHOP_ITEM_PRICE_PAISE ||
    pricePaise > MAX_SHOP_ITEM_PRICE_PAISE ||
    mrpPaise < MIN_SHOP_ITEM_PRICE_PAISE ||
    mrpPaise > MAX_SHOP_ITEM_PRICE_PAISE
  ) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Price and MRP must be integer paise between 1 and 10,000,000',
    });
  }

  if (pricePaise > mrpPaise) {
    throw new UnprocessableEntityException({
      code: 'PRICE_ABOVE_MRP',
      message: 'Selling price cannot exceed MRP',
    });
  }
}

/**
 * Normalizes GST rate values (e.g. Decimal("18.00"), 18, "18") for equality comparison.
 */
export function normalizeGstValue(
  value: number | string | { toString(): string } | null,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value.toString().trim());
  return Number.isFinite(num) ? num.toFixed(2) : value.toString().trim();
}

/**
 * Returns true when hsnCode or gstRatePercent changed, requiring taxVerified reset to false.
 */
export function shouldResetTaxVerified(
  currentHsn: string | null,
  currentGst: number | string | { toString(): string } | null,
  nextHsn: string | null,
  nextGst: number | string | { toString(): string } | null,
): boolean {
  const hsnChanged = (currentHsn ?? null) !== (nextHsn ?? null);
  const gstChanged = normalizeGstValue(currentGst) !== normalizeGstValue(nextGst);
  return hsnChanged || gstChanged;
}

/**
 * Builds public relative media URLs with cache-busting ?v= parameter, or null if no image exists.
 */
export function buildProductImageUrls(
  productId: string,
  imageKey: string | null,
  imageVersion: number,
): ProductImageUrls | null {
  if (!imageKey || imageVersion <= 0) {
    return null;
  }
  return {
    thumb: `/api/v1/media/products/${productId}/thumb?v=${imageVersion}`,
    medium: `/api/v1/media/products/${productId}/medium?v=${imageVersion}`,
  };
}
