import { PackSizeUnit, ProductDietType } from '@prisma/client';

export const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_CSV_ROWS = 5000;
export const MAX_IMPORT_ERRORS = 200;

export const CATEGORY_CSV_HEADERS = ['code', 'name', 'description', 'sort_order'] as const;

export const PRODUCT_CSV_HEADERS = [
  'code',
  'name',
  'category',
  'subcategory',
  'brand',
  'description',
  'pack_quantity',
  'pack_unit',
  'diet_type',
  'sold_loose_candidate',
  'reference_mrp_paise',
  'barcode',
  'hsn_code',
  'gst_rate_percent',
] as const;

export interface CsvRowError {
  line: number;
  field: string;
  message: string;
}

export interface ValidatedCategoryCsvRow {
  line: number;
  code: string | null;
  name: string;
  description: string | null;
  sortOrder: number;
}

export interface ValidatedProductCsvRow {
  line: number;
  code: string;
  name: string;
  category: string;
  subcategory: string | null;
  brand: string | null;
  description: string | null;
  packSizeValue: string;
  packSizeUnit: PackSizeUnit;
  dietType: ProductDietType;
  soldLooseCandidate: boolean;
  referenceMrpPaise: number | null;
  barcode: string | null;
  hsnCode: string | null;
  gstRatePercent: string | null;
}

const CODE_REGEX = /^[A-Z0-9_-]{3,20}$/;
const BARCODE_REGEX = /^\d{8,14}$/;
const HSN_REGEX = /^(\d{4}|\d{6}|\d{8})$/;

const UNIT_MAP: Record<string, PackSizeUnit> = {
  g: PackSizeUnit.G,
  kg: PackSizeUnit.KG,
  ml: PackSizeUnit.ML,
  l: PackSizeUnit.L,
  pc: PackSizeUnit.PC,
  m: PackSizeUnit.M,
};

const DIET_VALUES = new Set<string>(Object.values(ProductDietType));

/**
 * Strips a UTF-8 BOM (0xEF, 0xBB, 0xBF) if present and decodes as UTF-8.
 */
export function stripUtf8Bom(buffer: Buffer): string {
  const text = buffer.toString('utf8');
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Verifies that the CSV header row matches the expected columns in exact order.
 */
export function validateExactCsvHeader(
  actualHeaders: string[],
  expectedHeaders: readonly string[],
): boolean {
  if (actualHeaders.length !== expectedHeaders.length) {
    return false;
  }
  return expectedHeaders.every((col, index) => actualHeaders[index]?.trim() === col);
}

/**
 * Validates a single category CSV row and returns either normalized data or field errors.
 */
export function validateCategoryCsvRow(
  raw: Record<string, string>,
  line: number,
  seenCodes: Set<string>,
): { value?: ValidatedCategoryCsvRow; errors: CsvRowError[] } {
  const errors: CsvRowError[] = [];
  const codeRaw = (raw.code ?? '').trim();
  const name = (raw.name ?? '').trim();
  const descriptionRaw = (raw.description ?? '').trim();
  const sortOrderRaw = (raw.sort_order ?? '').trim();

  let code: string | null = null;
  if (codeRaw.length > 0) {
    if (!CODE_REGEX.test(codeRaw)) {
      errors.push({ line, field: 'code', message: 'code must match ^[A-Z0-9_-]{3,20}$' });
    } else if (seenCodes.has(codeRaw)) {
      errors.push({ line, field: 'code', message: `Duplicate code "${codeRaw}" in file` });
    } else {
      seenCodes.add(codeRaw);
      code = codeRaw;
    }
  }

  if (name.length < 2 || name.length > 80) {
    errors.push({ line, field: 'name', message: 'name must be 2-80 characters' });
  }

  if (descriptionRaw.length > 500) {
    errors.push({
      line,
      field: 'description',
      message: 'description must be at most 500 characters',
    });
  }

  let sortOrder = 0;
  if (sortOrderRaw.length > 0) {
    if (!/^-?\d+$/.test(sortOrderRaw)) {
      errors.push({ line, field: 'sort_order', message: 'sort_order must be an integer' });
    } else {
      sortOrder = Number(sortOrderRaw);
    }
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    value: {
      line,
      code,
      name,
      description: descriptionRaw.length > 0 ? descriptionRaw : null,
      sortOrder,
    },
    errors: [],
  };
}

/**
 * Validates a single product CSV row against all catalogue import rules.
 */
export function validateProductCsvRow(
  raw: Record<string, string>,
  line: number,
  seenCodes: Set<string>,
): { value?: ValidatedProductCsvRow; errors: CsvRowError[] } {
  const errors: CsvRowError[] = [];

  const code = (raw.code ?? '').trim();
  const name = (raw.name ?? '').trim();
  const category = (raw.category ?? '').trim();
  const subcategoryRaw = (raw.subcategory ?? '').trim();
  const brandRaw = (raw.brand ?? '').trim();
  const descriptionRaw = (raw.description ?? '').trim();
  const packQtyRaw = (raw.pack_quantity ?? '').trim();
  const packUnitRaw = (raw.pack_unit ?? '').trim().toLowerCase();
  const dietTypeRaw = (raw.diet_type ?? '').trim().toUpperCase();
  const soldLooseRaw = (raw.sold_loose_candidate ?? '').trim().toUpperCase();
  const refMrpRaw = (raw.reference_mrp_paise ?? '').trim();
  const barcodeRaw = (raw.barcode ?? '').trim();
  const hsnRaw = (raw.hsn_code ?? '').trim();
  const gstRaw = (raw.gst_rate_percent ?? '').trim();

  if (!CODE_REGEX.test(code)) {
    errors.push({ line, field: 'code', message: 'code must match ^[A-Z0-9_-]{3,20}$' });
  } else if (seenCodes.has(code)) {
    errors.push({ line, field: 'code', message: `Duplicate code "${code}" in file` });
  } else {
    seenCodes.add(code);
  }

  if (name.length < 2 || name.length > 120) {
    errors.push({ line, field: 'name', message: 'name must be 2-120 characters' });
  }

  if (category.length < 2 || category.length > 80) {
    errors.push({ line, field: 'category', message: 'category is required (2-80 characters)' });
  }

  if (subcategoryRaw.length > 0 && (subcategoryRaw.length < 2 || subcategoryRaw.length > 80)) {
    errors.push({ line, field: 'subcategory', message: 'subcategory must be 2-80 characters' });
  }

  if (brandRaw.length > 80) {
    errors.push({ line, field: 'brand', message: 'brand must be at most 80 characters' });
  }

  if (descriptionRaw.length > 500) {
    errors.push({
      line,
      field: 'description',
      message: 'description must be at most 500 characters',
    });
  }

  const packQty = Number(packQtyRaw);
  if (!packQtyRaw || !Number.isFinite(packQty) || packQty <= 0) {
    errors.push({ line, field: 'pack_quantity', message: 'pack_quantity must be a number > 0' });
  }

  const packSizeUnit = UNIT_MAP[packUnitRaw];
  if (!packSizeUnit) {
    errors.push({
      line,
      field: 'pack_unit',
      message: 'pack_unit must be one of g, kg, ml, l, pc, m',
    });
  }

  let dietType: ProductDietType = ProductDietType.UNSPECIFIED;
  if (dietTypeRaw.length > 0) {
    if (!DIET_VALUES.has(dietTypeRaw)) {
      errors.push({
        line,
        field: 'diet_type',
        message: 'diet_type must be VEG, NON_VEG, NOT_APPLICABLE, or UNSPECIFIED',
      });
    } else {
      dietType = dietTypeRaw as ProductDietType;
    }
  }

  let soldLooseCandidate = false;
  if (soldLooseRaw.length > 0) {
    if (soldLooseRaw === 'TRUE') {
      soldLooseCandidate = true;
    } else if (soldLooseRaw === 'FALSE') {
      soldLooseCandidate = false;
    } else {
      errors.push({
        line,
        field: 'sold_loose_candidate',
        message: 'sold_loose_candidate must be TRUE or FALSE',
      });
    }
  }

  let referenceMrpPaise: number | null = null;
  if (refMrpRaw.length > 0) {
    if (!/^\d+$/.test(refMrpRaw)) {
      errors.push({
        line,
        field: 'reference_mrp_paise',
        message: 'reference_mrp_paise must be a non-negative integer',
      });
    } else {
      referenceMrpPaise = Number(refMrpRaw);
    }
  }

  let barcode: string | null = null;
  if (barcodeRaw.length > 0) {
    if (!BARCODE_REGEX.test(barcodeRaw)) {
      errors.push({ line, field: 'barcode', message: 'barcode must be 8-14 digits' });
    } else {
      barcode = barcodeRaw;
    }
  }

  let hsnCode: string | null = null;
  if (hsnRaw.length > 0) {
    if (!HSN_REGEX.test(hsnRaw)) {
      errors.push({ line, field: 'hsn_code', message: 'hsn_code must be 4, 6, or 8 digits' });
    } else {
      hsnCode = hsnRaw;
    }
  }

  let gstRatePercent: string | null = null;
  if (gstRaw.length > 0) {
    const gstNum = Number(gstRaw);
    if (!Number.isFinite(gstNum) || gstNum < 0 || gstNum > 40) {
      errors.push({
        line,
        field: 'gst_rate_percent',
        message: 'gst_rate_percent must be between 0 and 40',
      });
    } else {
      gstRatePercent = gstNum.toFixed(2);
    }
  }

  if (errors.length > 0 || !packSizeUnit) {
    return { errors };
  }

  return {
    value: {
      line,
      code,
      name,
      category,
      subcategory: subcategoryRaw.length > 0 ? subcategoryRaw : null,
      brand: brandRaw.length > 0 ? brandRaw : null,
      description: descriptionRaw.length > 0 ? descriptionRaw : null,
      packSizeValue: packQty.toFixed(3),
      packSizeUnit,
      dietType,
      soldLooseCandidate,
      referenceMrpPaise,
      barcode,
      hsnCode,
      gstRatePercent,
    },
    errors: [],
  };
}
