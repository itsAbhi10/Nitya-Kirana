-- a. Create roles table and seed fixed reference roles (1=CUSTOMER, 2=SHOPKEEPER, 3=ADMIN)
CREATE TABLE "roles" (
    "id" SMALLINT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

INSERT INTO "roles" ("id", "code", "name", "description", "created_at", "updated_at") VALUES
    (1, 'CUSTOMER', 'Customer', 'Marketplace customer', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'SHOPKEEPER', 'Shop owner', 'Kirana shop owner', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'ADMIN', 'Super admin', 'Platform administrator', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- b. Add users.role_id as nullable and backfill from roles.code
ALTER TABLE "users" ADD COLUMN "role_id" SMALLINT;

UPDATE "users" u
SET "role_id" = r."id"
FROM "roles" r
WHERE r."code" = u."role"::text;

-- c. Add role_id as nullable to profile tables and backfill
ALTER TABLE "customer_profiles" ADD COLUMN "role_id" SMALLINT;
UPDATE "customer_profiles" SET "role_id" = 1;

ALTER TABLE "shopkeeper_profiles" ADD COLUMN "role_id" SMALLINT;
UPDATE "shopkeeper_profiles" SET "role_id" = 2;

-- d. Safety check before enforcing NOT NULL and constraints
DO $$
DECLARE
    v_missing_user_roles INTEGER;
    v_bad_customer_profiles INTEGER;
    v_bad_shopkeeper_profiles INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_missing_user_roles
    FROM "users"
    WHERE "role_id" IS NULL;

    IF v_missing_user_roles > 0 THEN
        RAISE EXCEPTION 'Migration aborted: % user(s) have no matching role in roles table', v_missing_user_roles;
    END IF;

    SELECT COUNT(*) INTO v_bad_customer_profiles
    FROM "customer_profiles" cp
    JOIN "users" u ON u."id" = cp."user_id"
    WHERE u."role_id" <> 1;

    IF v_bad_customer_profiles > 0 THEN
        RAISE EXCEPTION 'Migration aborted: % customer_profile(s) belong to a user whose role is not CUSTOMER', v_bad_customer_profiles;
    END IF;

    SELECT COUNT(*) INTO v_bad_shopkeeper_profiles
    FROM "shopkeeper_profiles" sp
    JOIN "users" u ON u."id" = sp."user_id"
    WHERE u."role_id" <> 2;

    IF v_bad_shopkeeper_profiles > 0 THEN
        RAISE EXCEPTION 'Migration aborted: % shopkeeper_profile(s) belong to a user whose role is not SHOPKEEPER', v_bad_shopkeeper_profiles;
    END IF;
END $$;

-- e. Enforce NOT NULL, indexes, unique keys, FKs, composite FKs, and CHECK constraints
ALTER TABLE "users" ALTER COLUMN "role_id" SET NOT NULL;
ALTER TABLE "customer_profiles" ALTER COLUMN "role_id" SET NOT NULL;
ALTER TABLE "shopkeeper_profiles" ALTER COLUMN "role_id" SET NOT NULL;

CREATE INDEX "users_role_id_idx" ON "users"("role_id");
CREATE UNIQUE INDEX "users_id_role_id_key" ON "users"("id", "role_id");
CREATE UNIQUE INDEX "customer_profiles_user_id_role_id_key" ON "customer_profiles"("user_id", "role_id");
CREATE UNIQUE INDEX "shopkeeper_profiles_user_id_role_id_key" ON "shopkeeper_profiles"("user_id", "role_id");

ALTER TABLE "users"
    ADD CONSTRAINT "users_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "customer_profiles"
    ADD CONSTRAINT "customer_profiles_user_id_role_id_fkey"
    FOREIGN KEY ("user_id", "role_id") REFERENCES "users"("id", "role_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "customer_profiles"
    ADD CONSTRAINT "customer_profiles_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "customer_profiles"
    ADD CONSTRAINT "customer_profiles_role_id_check"
    CHECK ("role_id" = 1);

ALTER TABLE "shopkeeper_profiles"
    ADD CONSTRAINT "shopkeeper_profiles_user_id_role_id_fkey"
    FOREIGN KEY ("user_id", "role_id") REFERENCES "users"("id", "role_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "shopkeeper_profiles"
    ADD CONSTRAINT "shopkeeper_profiles_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "shopkeeper_profiles"
    ADD CONSTRAINT "shopkeeper_profiles_role_id_check"
    CHECK ("role_id" = 2);

ALTER TABLE "customer_profiles" DROP CONSTRAINT "customer_profiles_user_id_fkey";
ALTER TABLE "shopkeeper_profiles" DROP CONSTRAINT "shopkeeper_profiles_user_id_fkey";

-- f. Drop old users.role column and old user_role enum type
ALTER TABLE "users" DROP COLUMN "role";
DROP TYPE "user_role";
