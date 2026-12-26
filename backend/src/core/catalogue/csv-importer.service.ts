import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Prisma, ProductSource, ProductStatus } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeGstValue, shouldResetTaxVerified } from './catalogue-rules';
import {
  CATEGORY_CSV_HEADERS,
  CsvRowError,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  MAX_IMPORT_ERRORS,
  PRODUCT_CSV_HEADERS,
  ValidatedCategoryCsvRow,
  ValidatedProductCsvRow,
  stripUtf8Bom,
  validateCategoryCsvRow,
  validateExactCsvHeader,
  validateProductCsvRow,
} from './csv-validator';

export interface ImportReport {
  dryRun: boolean;
  totalRows: number;
  created: number;
  updated: number;
  unchanged: number;
  categoriesCreated: number;
  subcategoriesCreated: number;
  errors: CsvRowError[];
}

class DryRunRollbackError extends Error {
  constructor(public readonly report: ImportReport) {
    super('DRY_RUN_ROLLBACK');
  }
}

@Injectable()
export class CsvImporterService {
  private readonly logger = new Logger(CsvImporterService.name);

  constructor(private readonly prisma: PrismaService) {}

  async importCategories(
    buffer: Buffer,
    options: { dryRun: boolean; adminUserId?: string },
  ): Promise<ImportReport> {
    const records = this.parseCsvRecords(buffer, CATEGORY_CSV_HEADERS);
    const seenCodes = new Set<string>();
    const validRows: ValidatedCategoryCsvRow[] = [];
    const errors: CsvRowError[] = [];

    for (let i = 0; i < records.length; i++) {
      const line = i + 2;
      const result = validateCategoryCsvRow(records[i], line, seenCodes);
      if (result.errors.length > 0) {
        for (const err of result.errors) {
          if (errors.length < MAX_IMPORT_ERRORS) errors.push(err);
        }
      } else if (result.value) {
        validRows.push(result.value);
      }
    }

    if (errors.length > 0) {
      this.logger.log(
        `Category CSV validation failed: rows=${records.length}, errors=${errors.length}, admin=${options.adminUserId ?? 'seed'}`,
      );
      return {
        dryRun: options.dryRun,
        totalRows: records.length,
        created: 0,
        updated: 0,
        unchanged: 0,
        categoriesCreated: 0,
        subcategoriesCreated: 0,
        errors,
      };
    }

    try {
      const report = await this.prisma.$transaction(async (tx) => {
        let created = 0;
        let updated = 0;
        let unchanged = 0;

        for (const row of validRows) {
          const existing = row.code
            ? await tx.category.findUnique({ where: { code: row.code } })
            : await tx.category.findFirst({ where: { parentId: null, name: row.name } });

          if (!existing) {
            await tx.category.create({
              data: {
                code: row.code,
                name: row.name,
                description: row.description,
                sortOrder: row.sortOrder,
                parentId: null,
              },
            });
            created += 1;
            continue;
          }

          const isSame =
            existing.name === row.name &&
            (existing.description ?? null) === row.description &&
            existing.sortOrder === row.sortOrder &&
            (row.code === null || existing.code === row.code);

          if (isSame) {
            unchanged += 1;
          } else {
            await tx.category.update({
              where: { id: existing.id },
              data: {
                ...(row.code ? { code: row.code } : {}),
                name: row.name,
                description: row.description,
                sortOrder: row.sortOrder,
              },
            });
            updated += 1;
          }
        }

        const out: ImportReport = {
          dryRun: options.dryRun,
          totalRows: records.length,
          created,
          updated,
          unchanged,
          categoriesCreated: created,
          subcategoriesCreated: 0,
          errors: [],
        };

        if (options.dryRun) {
          throw new DryRunRollbackError(out);
        }
        return out;
      });

      this.logger.log(
        `Category CSV import completed: dryRun=${options.dryRun}, total=${report.totalRows}, created=${report.created}, updated=${report.updated}, unchanged=${report.unchanged}, admin=${options.adminUserId ?? 'seed'}`,
      );
      return report;
    } catch (err) {
      if (err instanceof DryRunRollbackError) {
        this.logger.log(
          `Category CSV dryRun completed: total=${err.report.totalRows}, created=${err.report.created}, updated=${err.report.updated}, unchanged=${err.report.unchanged}, admin=${options.adminUserId ?? 'seed'}`,
        );
        return err.report;
      }
      this.rethrowPrismaConflict(err);
    }
  }

  async importProducts(
    buffer: Buffer,
    options: { dryRun: boolean; adminUserId?: string },
  ): Promise<ImportReport> {
    const records = this.parseCsvRecords(buffer, PRODUCT_CSV_HEADERS);
    const seenCodes = new Set<string>();
    const validRows: ValidatedProductCsvRow[] = [];
    const errors: CsvRowError[] = [];

    for (let i = 0; i < records.length; i++) {
      const line = i + 2;
      const result = validateProductCsvRow(records[i], line, seenCodes);
      if (result.errors.length > 0) {
        for (const err of result.errors) {
          if (errors.length < MAX_IMPORT_ERRORS) errors.push(err);
        }
      } else if (result.value) {
        validRows.push(result.value);
      }
    }

    if (errors.length > 0) {
      this.logger.log(
        `Product CSV validation failed: rows=${records.length}, errors=${errors.length}, admin=${options.adminUserId ?? 'seed'}`,
      );
      return {
        dryRun: options.dryRun,
        totalRows: records.length,
        created: 0,
        updated: 0,
        unchanged: 0,
        categoriesCreated: 0,
        subcategoriesCreated: 0,
        errors,
      };
    }

    try {
      const report = await this.prisma.$transaction(
        async (tx) => {
          let created = 0;
          let updated = 0;
          let unchanged = 0;
          let categoriesCreated = 0;
          let subcategoriesCreated = 0;

          const topCategories = await tx.category.findMany({
            where: { parentId: null },
          });
          const topByName = new Map<string, { id: string; sortOrder: number }>();
          let nextTopSort = 1;
          for (const cat of topCategories) {
            topByName.set(cat.name.toLowerCase(), { id: cat.id, sortOrder: cat.sortOrder });
            if (cat.sortOrder >= nextTopSort) nextTopSort = cat.sortOrder + 1;
          }

          const subCategories = await tx.category.findMany({
            where: { parentId: { not: null } },
          });
          const subByKey = new Map<string, string>();
          const nextSubSortByParent = new Map<string, number>();
          for (const sub of subCategories) {
            if (sub.parentId) {
              subByKey.set(`${sub.parentId}::${sub.name.toLowerCase()}`, sub.id);
              const curr = nextSubSortByParent.get(sub.parentId) ?? 1;
              if (sub.sortOrder >= curr) {
                nextSubSortByParent.set(sub.parentId, sub.sortOrder + 1);
              }
            }
          }

          for (const row of validRows) {
            const topKey = row.category.toLowerCase();
            let topCat = topByName.get(topKey);
            if (!topCat) {
              const createdCat = await tx.category.create({
                data: {
                  name: row.category,
                  parentId: null,
                  sortOrder: nextTopSort++,
                },
              });
              topCat = { id: createdCat.id, sortOrder: createdCat.sortOrder };
              topByName.set(topKey, topCat);
              categoriesCreated += 1;
            }

            let targetCategoryId = topCat.id;
            if (row.subcategory) {
              const subKey = `${topCat.id}::${row.subcategory.toLowerCase()}`;
              let subId = subByKey.get(subKey);
              if (!subId) {
                const sortOrder = nextSubSortByParent.get(topCat.id) ?? 1;
                const createdSub = await tx.category.create({
                  data: {
                    name: row.subcategory,
                    parentId: topCat.id,
                    sortOrder,
                  },
                });
                subId = createdSub.id;
                subByKey.set(subKey, subId);
                nextSubSortByParent.set(topCat.id, sortOrder + 1);
                subcategoriesCreated += 1;
              }
              targetCategoryId = subId;
            }

            const existing = await tx.product.findUnique({ where: { code: row.code } });
            if (!existing) {
              await tx.product.create({
                data: {
                  code: row.code,
                  name: row.name,
                  categoryId: targetCategoryId,
                  brand: row.brand,
                  description: row.description,
                  packSizeValue: row.packSizeValue,
                  packSizeUnit: row.packSizeUnit,
                  dietType: row.dietType,
                  soldLooseCandidate: row.soldLooseCandidate,
                  referenceMrpPaise: row.referenceMrpPaise,
                  barcode: row.barcode,
                  hsnCode: row.hsnCode,
                  gstRatePercent: row.gstRatePercent,
                  taxVerified: false,
                  status: ProductStatus.ACTIVE,
                  source: ProductSource.MASTER,
                  ownerShopId: null,
                  updatedByUserId: options.adminUserId ?? null,
                },
              });
              created += 1;
              continue;
            }

            // On UPDATE, blank barcode/hsn/gst cells preserve existing values
            const nextBarcode = row.barcode ?? existing.barcode;
            const nextHsn = row.hsnCode ?? existing.hsnCode;
            const nextGst = row.gstRatePercent ?? existing.gstRatePercent?.toFixed(2) ?? null;

            const taxChanged = shouldResetTaxVerified(
              existing.hsnCode,
              existing.gstRatePercent,
              nextHsn,
              nextGst,
            );

            const isSame =
              existing.name === row.name &&
              existing.categoryId === targetCategoryId &&
              (existing.brand ?? null) === row.brand &&
              (existing.description ?? null) === row.description &&
              Number(existing.packSizeValue).toFixed(3) === row.packSizeValue &&
              existing.packSizeUnit === row.packSizeUnit &&
              existing.dietType === row.dietType &&
              existing.soldLooseCandidate === row.soldLooseCandidate &&
              (existing.referenceMrpPaise ?? null) === row.referenceMrpPaise &&
              (existing.barcode ?? null) === (nextBarcode ?? null) &&
              (existing.hsnCode ?? null) === (nextHsn ?? null) &&
              normalizeGstValue(existing.gstRatePercent) === normalizeGstValue(nextGst);

            if (isSame) {
              unchanged += 1;
              continue;
            }

            await tx.product.update({
              where: { id: existing.id },
              data: {
                name: row.name,
                categoryId: targetCategoryId,
                brand: row.brand,
                description: row.description,
                packSizeValue: row.packSizeValue,
                packSizeUnit: row.packSizeUnit,
                dietType: row.dietType,
                soldLooseCandidate: row.soldLooseCandidate,
                referenceMrpPaise: row.referenceMrpPaise,
                barcode: nextBarcode,
                hsnCode: nextHsn,
                gstRatePercent: nextGst,
                ...(taxChanged ? { taxVerified: false } : {}),
                updatedByUserId: options.adminUserId ?? null,
              },
            });
            updated += 1;
          }

          const out: ImportReport = {
            dryRun: options.dryRun,
            totalRows: records.length,
            created,
            updated,
            unchanged,
            categoriesCreated,
            subcategoriesCreated,
            errors: [],
          };

          if (options.dryRun) {
            throw new DryRunRollbackError(out);
          }
          return out;
        },
        { timeout: 60000 },
      );

      this.logger.log(
        `Product CSV import completed: dryRun=${options.dryRun}, total=${report.totalRows}, created=${report.created}, updated=${report.updated}, unchanged=${report.unchanged}, cats=${report.categoriesCreated}, subcats=${report.subcategoriesCreated}, admin=${options.adminUserId ?? 'seed'}`,
      );
      return report;
    } catch (err) {
      if (err instanceof DryRunRollbackError) {
        this.logger.log(
          `Product CSV dryRun completed: total=${err.report.totalRows}, created=${err.report.created}, updated=${err.report.updated}, unchanged=${err.report.unchanged}, admin=${options.adminUserId ?? 'seed'}`,
        );
        return err.report;
      }
      this.rethrowPrismaConflict(err);
    }
  }

  private parseCsvRecords(
    buffer: Buffer,
    expectedHeaders: readonly string[],
  ): Record<string, string>[] {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException({
        code: 'IMPORT_INVALID_HEADER',
        message: 'CSV file is empty',
      });
    }
    if (buffer.length > MAX_CSV_BYTES) {
      throw new PayloadTooLargeException({
        code: 'FILE_TOO_LARGE',
        message: 'CSV file exceeds the maximum allowed size of 2 MB',
      });
    }

    const text = stripUtf8Bom(buffer);
    let rawRows: string[][];
    try {
      rawRows = parse(text, {
        columns: false,
        skip_empty_lines: true,
        relax_column_count: false,
      });
    } catch (err) {
      throw new BadRequestException({
        code: 'IMPORT_INVALID_HEADER',
        message: err instanceof Error ? `Invalid CSV format: ${err.message}` : 'Invalid CSV format',
      });
    }

    if (rawRows.length === 0 || !validateExactCsvHeader(rawRows[0], expectedHeaders)) {
      throw new BadRequestException({
        code: 'IMPORT_INVALID_HEADER',
        message: `CSV header must contain exactly: ${expectedHeaders.join(', ')}`,
      });
    }

    const dataRows = rawRows.slice(1);
    if (dataRows.length > MAX_CSV_ROWS) {
      throw new BadRequestException({
        code: 'IMPORT_TOO_MANY_ROWS',
        message: `CSV file exceeds the maximum of ${MAX_CSV_ROWS} rows`,
      });
    }

    return dataRows.map((cells) => {
      const record: Record<string, string> = {};
      expectedHeaders.forEach((header, idx) => {
        record[header] = cells[idx] ?? '';
      });
      return record;
    });
  }

  private rethrowPrismaConflict(err: unknown): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException({
        code: 'DUPLICATE_PRODUCT',
        message: 'CSV contains a duplicate product barcode, code, or name/pack/brand combination',
      });
    }
    throw err;
  }
}
