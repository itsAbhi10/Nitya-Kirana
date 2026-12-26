-- CreateEnum
CREATE TYPE "shop_document_type" AS ENUM ('SHOP_ACT_LICENCE', 'FSSAI_LICENCE');

-- CreateEnum
CREATE TYPE "shop_review_action" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "shop_status" AS ENUM ('PENDING_DOCUMENTS', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateTable
CREATE TABLE "shop_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shop_id" UUID NOT NULL,
    "type" "shop_document_type" NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_review_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shop_id" UUID NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "action" "shop_review_action" NOT NULL,
    "reason" VARCHAR(500),
    "shop_act_verified" BOOLEAN NOT NULL,
    "fssai_verified" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_review_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopkeeper_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "owner_name" VARCHAR(60) NOT NULL,
    "email" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopkeeper_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shops" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_user_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "address_line" VARCHAR(255) NOT NULL,
    "city" VARCHAR(80) NOT NULL,
    "state" VARCHAR(80) NOT NULL,
    "pincode" VARCHAR(6) NOT NULL,
    "shop_act_licence_number" VARCHAR(30) NOT NULL,
    "shop_act_expiry_date" DATE,
    "fssai_number" VARCHAR(14) NOT NULL,
    "fssai_expiry_date" DATE NOT NULL,
    "status" "shop_status" NOT NULL DEFAULT 'PENDING_DOCUMENTS',
    "rejection_reason" VARCHAR(500),
    "submitted_at" TIMESTAMP(3),
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shops_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_documents_storage_key_key" ON "shop_documents"("storage_key");

-- CreateIndex
CREATE INDEX "shop_documents_shop_id_type_is_current_idx" ON "shop_documents"("shop_id", "type", "is_current");

-- CreateIndex
CREATE INDEX "shop_review_events_shop_id_created_at_idx" ON "shop_review_events"("shop_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "shopkeeper_profiles_user_id_key" ON "shopkeeper_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "shopkeeper_profiles_email_key" ON "shopkeeper_profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX "shops_owner_user_id_key" ON "shops"("owner_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "shops_fssai_number_key" ON "shops"("fssai_number");

-- CreateIndex
CREATE INDEX "shops_status_submitted_at_idx" ON "shops"("status", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "shops_state_shop_act_licence_number_key" ON "shops"("state", "shop_act_licence_number");

-- AddForeignKey
ALTER TABLE "shop_documents" ADD CONSTRAINT "shop_documents_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_review_events" ADD CONSTRAINT "shop_review_events_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_review_events" ADD CONSTRAINT "shop_review_events_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopkeeper_profiles" ADD CONSTRAINT "shopkeeper_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
