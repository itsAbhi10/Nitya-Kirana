-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "shop_review_action" ADD VALUE 'SUSPENDED';
ALTER TYPE "shop_review_action" ADD VALUE 'REACTIVATED';

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "suspension_reason" VARCHAR(500);
