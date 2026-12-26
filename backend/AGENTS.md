# Nitya-Kirana Backend — Engineering Rules for AI & Contributors

Every future session and contributor must follow these rules strictly:

1. **Money is integer paise.** Never use floating-point numbers (`number` with decimals, `float`, `double`, `NUMERIC` floats) for money. Store and compute all monetary amounts in integer paise (`1 INR = 100 paise`).
2. **Prisma migrations only.** Every database schema or extension change must be a Prisma migration (`pnpm db:migrate`). Never edit the database schema by hand.
3. **Never delete orders or payments.** Mark orders as cancelled and payments as refunded/voided; preserve financial and audit history.
4. **Auth & DTO validation on every route.** Every route must enforce a role/auth check unless explicitly marked public. Validate all incoming payloads, params, and queries with DTOs (`class-validator` + global `ValidationPipe`).
5. **Webhooks must be verified and idempotent.** Payment and WhatsApp webhooks must verify cryptographic signatures and safely handle duplicate deliveries (idempotency).
6. **Protect sensitive data in logs.** Never log OTPs, JWTs/tokens, passwords, full phone numbers, or identity documents. Always mask phone numbers and redact auth headers/cookies.
7. **Data minimization (India DPDP Act).** Collect and retain only the personal data strictly needed for the operation (India DPDP Act duties take effect 13 May 2027).
8. **Strict module boundaries & role isolation.** Keep modules small with clear boundaries. Never perform cross-module database queries directly; call the owning module's exported service instead. Roles are separated by folder (`src/modules/customer/`, and future shopkeeper/admin folders): a role module must never import from another role module. Shared, role-independent code lives in `src/core/`.
9. **Tests & documentation.** Add or update unit/e2e tests with every change. Update `README.md` whenever scripts, setup steps, or environment variables change.
10. **No unprompted Git commands.** Do not run `git` commands (`init`, `add`, `commit`, `push`, etc.) unless the user explicitly asks.
11. **Private files & document history.** Uploaded files are never public or statically served; always stream them through authenticated endpoints with `X-Content-Type-Options: nosniff`. Never delete uploaded document rows or files on replacement—mark older versions `isCurrent = false`.
12. **Explicit state machines.** All shop status transitions must go through the shared state machine (`src/core/shop/shop-state-machine.ts`). Never mutate `Shop.status` ad-hoc.
13. **Database-backed roles & profile integrity.** Roles (`roles` table: `1=CUSTOMER`, `2=SHOPKEEPER`, `3=ADMIN`) are reference data in the database. Application code uses role codes (`ROLE_CODES`) from `src/core/roles/role.constants.ts` and `RolesService`, never hardcoded numeric IDs. Fixed role IDs (`1`, `2`, `3`) never change or get reused; adding a new role requires a new migration with an explicit ID. Every role-specific profile table must have `role_id` with a composite FK `(user_id, role_id) -> users(id, role_id)` and a `CHECK (role_id = <id>)` constraint.
14. **Catalogue & media rules.**
    - Never delete categories, products, shop items, or product images; use `isActive`, `status` (`ACTIVE`/`INACTIVE`), or `isListed` flags instead.
    - Deactivating a category hides it and its products from shop pickers and future customer lists.
    - `GET /api/v1/media/products/:productId/:size` (re-encoded WebP `thumb`/`medium`) is the **only** public file route; shopkeeper licence documents remain strictly private.
    - `referenceMrpPaise` on master products is a hint only; shop selling price (`pricePaise`) and MRP (`mrpPaise`) are enforced at `pricePaise <= mrpPaise` (both in service logic and database `CHECK` constraints).
    - `hsnCode` and `gstRatePercent` require explicit admin verification (`taxVerified = true`); changing either automatically resets `taxVerified` to `false`.
