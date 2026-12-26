import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { maskPhone, normalizeIndianPhone } from '../../src/common/utils/phone.util';
import { isPasswordPolicySatisfied } from '../../src/core/auth/password.service';
import { ROLE_CODES } from '../../src/core/roles/role.constants';

async function main(): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }

  const databaseUrl = process.env.DATABASE_URL;
  const rawPhone = process.env.ADMIN_PHONE;
  const password = process.env.ADMIN_PASSWORD;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  if (!rawPhone || !password) {
    throw new Error('ADMIN_PHONE and ADMIN_PASSWORD must be set in .env to run db:seed:admin');
  }

  const phone = normalizeIndianPhone(rawPhone);
  if (!phone) {
    throw new Error('ADMIN_PHONE must be a valid Indian mobile number');
  }
  if (!isPasswordPolicySatisfied(password)) {
    throw new Error('ADMIN_PASSWORD must be 8-64 chars with at least one letter and one number');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const adminRole = await prisma.role.findUnique({
      where: { code: ROLE_CODES.ADMIN },
      select: { id: true, code: true },
    });

    if (!adminRole) {
      throw new Error('ADMIN role not found in roles table. Run migrations first.');
    }

    const existing = await prisma.user.findUnique({
      where: { phone },
      include: { role: { select: { code: true } } },
    });

    if (existing) {
      console.log(
        `Admin seed skipped: user ${maskPhone(phone)} already exists (${existing.role.code}).`,
      );
      return;
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    await prisma.user.create({
      data: {
        phone,
        passwordHash,
        roleId: adminRole.id,
        status: UserStatus.ACTIVE,
      },
    });

    console.log(`Admin user seeded for ${maskPhone(phone)}.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('Admin seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
