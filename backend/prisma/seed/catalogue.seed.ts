import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { CsvImporterService } from '../../src/core/catalogue/csv-importer.service';
import {
  PRODUCT_CSV_HEADERS,
  stripUtf8Bom,
} from '../../src/core/catalogue/csv-validator';
import { PrismaService } from '../../src/prisma/prisma.service';

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Normalizes known formatting quirks in the seed CSV (trailing comma column,
 * rupee-formatted MRP like "? 60.00", and "%" suffix on GST) in-memory without
 * modifying the source CSV file on disk.
 */
function normalizeSeedProductsCsv(buffer: Buffer): Buffer {
  const text = stripUtf8Bom(buffer);
  const rows = parse(text, {
    columns: false,
    skip_empty_lines: true,
    relax_column_count: true,
  }) as string[][];

  if (rows.length === 0) {
    return buffer;
  }

  const outLines: string[] = [PRODUCT_CSV_HEADERS.join(',')];

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i].slice(0, PRODUCT_CSV_HEADERS.length);
    while (cells.length < PRODUCT_CSV_HEADERS.length) {
      cells.push('');
    }

    // Index 10: reference_mrp_paise (e.g. "? 60.00" or "₹ 60.00" -> "6000")
    const mrpRaw = (cells[10] ?? '').trim();
    if (mrpRaw.length > 0 && !/^\d+$/.test(mrpRaw)) {
      const cleaned = mrpRaw.replace(/[^0-9.]/g, '');
      const rupees = Number(cleaned);
      if (Number.isFinite(rupees) && rupees >= 0) {
        cells[10] = String(Math.round(rupees * 100));
      }
    }

    // Index 13: gst_rate_percent (e.g. "18%" -> "18")
    const gstRaw = (cells[13] ?? '').trim();
    if (gstRaw.endsWith('%')) {
      cells[13] = gstRaw.slice(0, -1).trim();
    }

    outLines.push(cells.map((c) => escapeCsvCell(c ?? '')).join(','));
  }

  return Buffer.from(outLines.join('\n'), 'utf8');
}

async function main(): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const categoriesPath = resolve(process.cwd(), 'prisma/seed-data/Nitya_Categories_Clean.csv');
  const productsPath = resolve(process.cwd(), 'prisma/seed-data/Nitya_Products_Clean.csv');

  if (!existsSync(categoriesPath) || !existsSync(productsPath)) {
    throw new Error('Seed CSV files not found under prisma/seed-data/');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const importer = new CsvImporterService(prisma as unknown as PrismaService);

    const catBuffer = readFileSync(categoriesPath);
    const catReport = await importer.importCategories(catBuffer, { dryRun: false });
    console.log('Categories import report:', JSON.stringify(catReport));
    if (catReport.errors.length > 0) {
      throw new Error(`Category seed failed with ${catReport.errors.length} errors`);
    }

    const rawProdBuffer = readFileSync(productsPath);
    const normalizedProdBuffer = normalizeSeedProductsCsv(rawProdBuffer);
    const prodReport = await importer.importProducts(normalizedProdBuffer, { dryRun: false });
    console.log('Products import report:', JSON.stringify(prodReport));
    if (prodReport.errors.length > 0) {
      throw new Error(`Product seed failed with ${prodReport.errors.length} errors`);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Catalogue seed failed:', err);
  process.exit(1);
});
