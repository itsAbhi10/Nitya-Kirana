-- CreateEnum
CREATE TYPE "pack_size_unit" AS ENUM ('G', 'KG', 'ML', 'L', 'PC', 'M');

-- CreateEnum
CREATE TYPE "product_diet_type" AS ENUM ('VEG', 'NON_VEG', 'NOT_APPLICABLE', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "product_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "product_source" AS ENUM ('MASTER', 'SHOP_CUSTOM');

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(30),
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500),
    "parent_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(30),
    "name" VARCHAR(120) NOT NULL,
    "category_id" UUID NOT NULL,
    "brand" VARCHAR(80),
    "description" VARCHAR(500),
    "pack_size_value" DECIMAL(10,3) NOT NULL,
    "pack_size_unit" "pack_size_unit" NOT NULL,
    "diet_type" "product_diet_type" NOT NULL DEFAULT 'UNSPECIFIED',
    "sold_loose_candidate" BOOLEAN NOT NULL DEFAULT false,
    "reference_mrp_paise" INTEGER,
    "barcode" VARCHAR(14),
    "hsn_code" VARCHAR(8),
    "gst_rate_percent" DECIMAL(5,2),
    "tax_verified" BOOLEAN NOT NULL DEFAULT false,
    "status" "product_status" NOT NULL DEFAULT 'ACTIVE',
    "source" "product_source" NOT NULL DEFAULT 'MASTER',
    "owner_shop_id" UUID,
    "image_key" VARCHAR(255),
    "image_version" INTEGER NOT NULL DEFAULT 0,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shop_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "mrp_paise" INTEGER NOT NULL,
    "in_stock" BOOLEAN NOT NULL DEFAULT true,
    "is_listed" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_code_key" ON "categories"("code");

-- CreateIndex
CREATE INDEX "categories_parent_id_sort_order_idx" ON "categories"("parent_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "categories_parent_id_name_key" ON "categories"("parent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "products_code_key" ON "products"("code");

-- CreateIndex
CREATE INDEX "products_category_id_idx" ON "products"("category_id");

-- CreateIndex
CREATE INDEX "products_status_idx" ON "products"("status");

-- CreateIndex
CREATE INDEX "products_owner_shop_id_idx" ON "products"("owner_shop_id");

-- CreateIndex
CREATE INDEX "products_name_idx" ON "products"("name");

-- CreateIndex
CREATE INDEX "shop_items_shop_id_is_listed_idx" ON "shop_items"("shop_id", "is_listed");

-- CreateIndex
CREATE UNIQUE INDEX "shop_items_shop_id_product_id_key" ON "shop_items"("shop_id", "product_id");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_owner_shop_id_fkey" FOREIGN KEY ("owner_shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_items" ADD CONSTRAINT "shop_items_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_items" ADD CONSTRAINT "shop_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Partial unique index for top-level categories (NULL parent_id)
CREATE UNIQUE INDEX "categories_top_level_name_key"
  ON "categories"("name")
  WHERE "parent_id" IS NULL;

-- Product database-level integrity constraints
ALTER TABLE "products"
  ADD CONSTRAINT "products_pack_size_value_positive_check"
  CHECK ("pack_size_value" > 0);

ALTER TABLE "products"
  ADD CONSTRAINT "products_reference_mrp_non_negative_check"
  CHECK ("reference_mrp_paise" IS NULL OR "reference_mrp_paise" >= 0);

ALTER TABLE "products"
  ADD CONSTRAINT "products_gst_rate_percent_range_check"
  CHECK ("gst_rate_percent" IS NULL OR ("gst_rate_percent" >= 0 AND "gst_rate_percent" <= 40));

ALTER TABLE "products"
  ADD CONSTRAINT "products_source_owner_check"
  CHECK (
    ("source" = 'MASTER' AND "owner_shop_id" IS NULL) OR
    ("source" = 'SHOP_CUSTOM' AND "owner_shop_id" IS NOT NULL)
  );

-- Partial unique indexes for barcode and duplicate protection
CREATE UNIQUE INDEX "products_barcode_unique_idx"
  ON "products"("barcode")
  WHERE "barcode" IS NOT NULL;

CREATE UNIQUE INDEX "products_master_dedup_idx"
  ON "products"(lower("name"), "pack_size_value", "pack_size_unit", coalesce(lower("brand"), ''))
  WHERE "source" = 'MASTER';

CREATE UNIQUE INDEX "products_shop_custom_dedup_idx"
  ON "products"("owner_shop_id", lower("name"), "pack_size_value", "pack_size_unit", coalesce(lower("brand"), ''))
  WHERE "source" = 'SHOP_CUSTOM';

-- ShopItem price and MRP constraints (integer paise, price <= MRP)
ALTER TABLE "shop_items"
  ADD CONSTRAINT "shop_items_price_range_check"
  CHECK ("price_paise" >= 1 AND "price_paise" <= 10000000);

ALTER TABLE "shop_items"
  ADD CONSTRAINT "shop_items_mrp_range_check"
  CHECK ("mrp_paise" >= 1 AND "mrp_paise" <= 10000000);

ALTER TABLE "shop_items"
  ADD CONSTRAINT "shop_items_price_lte_mrp_check"
  CHECK ("price_paise" <= "mrp_paise");
