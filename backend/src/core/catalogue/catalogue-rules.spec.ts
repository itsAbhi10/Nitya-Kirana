import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PackSizeUnit, ProductDietType } from '@prisma/client';
import {
  assertCategoryDepthAllowed,
  assertPriceWithinMrp,
  shouldResetTaxVerified,
} from './catalogue-rules';
import {
  CATEGORY_CSV_HEADERS,
  PRODUCT_CSV_HEADERS,
  validateCategoryCsvRow,
  validateExactCsvHeader,
  validateProductCsvRow,
} from './csv-validator';
import { formatPackLabel } from './pack-label';

describe('Catalogue rules & validators', () => {
  describe('formatPackLabel', () => {
    it('formats decimal pack values without trailing zeros and maps units', () => {
      expect(formatPackLabel('500.000', PackSizeUnit.G)).toBe('500 g');
      expect(formatPackLabel('1.500', PackSizeUnit.KG)).toBe('1.5 kg');
      expect(formatPackLabel(12, PackSizeUnit.PC)).toBe('12 pc');
      expect(formatPackLabel('1.000', PackSizeUnit.L)).toBe('1 l');
      expect(formatPackLabel('9.000', PackSizeUnit.M)).toBe('9 m');
      expect(formatPackLabel('250.000', PackSizeUnit.ML)).toBe('250 ml');
    });
  });

  describe('assertCategoryDepthAllowed', () => {
    it('allows top-level parent and rejects nesting deeper than 2', () => {
      expect(() => assertCategoryDepthAllowed(null)).not.toThrow();
      expect(() => assertCategoryDepthAllowed({ parentId: null })).not.toThrow();
      expect(() => assertCategoryDepthAllowed({ parentId: 'some-parent-id' })).toThrow(
        ConflictException,
      );
    });
  });

  describe('assertPriceWithinMrp', () => {
    it('allows valid paise price <= MRP and rejects price > MRP or out-of-range', () => {
      expect(() => assertPriceWithinMrp(5500, 6000)).not.toThrow();
      expect(() => assertPriceWithinMrp(6000, 6000)).not.toThrow();
      expect(() => assertPriceWithinMrp(6500, 6000)).toThrow(UnprocessableEntityException);
      expect(() => assertPriceWithinMrp(0, 100)).toThrow(BadRequestException);
    });
  });

  describe('shouldResetTaxVerified', () => {
    it('returns true only when HSN or GST actually changes', () => {
      expect(shouldResetTaxVerified('1101', '5.00', '1101', 5)).toBe(false);
      expect(shouldResetTaxVerified('1101', '5.00', '1102', '5.00')).toBe(true);
      expect(shouldResetTaxVerified('1101', '5.00', '1101', '12.00')).toBe(true);
    });
  });

  describe('CSV validators', () => {
    it('validates exact headers', () => {
      expect(validateExactCsvHeader([...CATEGORY_CSV_HEADERS], CATEGORY_CSV_HEADERS)).toBe(true);
      expect(validateExactCsvHeader(['code', 'name'], CATEGORY_CSV_HEADERS)).toBe(false);
      expect(validateExactCsvHeader([...PRODUCT_CSV_HEADERS], PRODUCT_CSV_HEADERS)).toBe(true);
    });

    it('validates category rows and catches duplicate codes', () => {
      const seen = new Set<string>();
      const ok = validateCategoryCsvRow(
        { code: 'CAT01', name: 'Fruits', description: 'Fresh', sort_order: '1' },
        2,
        seen,
      );
      expect(ok.errors).toEqual([]);
      expect(ok.value?.sortOrder).toBe(1);

      const dup = validateCategoryCsvRow(
        { code: 'CAT01', name: 'Vegetables', description: '', sort_order: '2' },
        3,
        seen,
      );
      expect(dup.errors[0]?.field).toBe('code');
    });

    it('validates product CSV rows for every rule', () => {
      const seen = new Set<string>();
      const valid = validateProductCsvRow(
        {
          code: 'GROC001',
          name: 'Aashirvaad Atta',
          category: 'Staples',
          subcategory: 'Atta',
          brand: 'Aashirvaad',
          description: 'Whole wheat',
          pack_quantity: '5',
          pack_unit: 'KG',
          diet_type: 'VEG',
          sold_loose_candidate: 'FALSE',
          reference_mrp_paise: '28000',
          barcode: '8901725123456',
          hsn_code: '11010000',
          gst_rate_percent: '5',
        },
        2,
        seen,
      );
      expect(valid.errors).toEqual([]);
      expect(valid.value?.packSizeUnit).toBe(PackSizeUnit.KG);
      expect(valid.value?.dietType).toBe(ProductDietType.VEG);

      const bad = validateProductCsvRow(
        {
          code: 'bad code',
          name: 'X',
          category: '',
          subcategory: '',
          brand: '',
          description: '',
          pack_quantity: '-1',
          pack_unit: 'box',
          diet_type: 'INVALID',
          sold_loose_candidate: 'MAYBE',
          reference_mrp_paise: '-5',
          barcode: '123',
          hsn_code: '12345',
          gst_rate_percent: '50',
        },
        3,
        seen,
      );
      expect(bad.errors.length).toBeGreaterThanOrEqual(9);
    });
  });
});
