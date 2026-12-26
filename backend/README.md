# Nitya-Kirana Backend

Backend foundation for **Nitya-Kirana**, a hyperlocal grocery marketplace for India.

## Prerequisites

- **Node.js 22 LTS** (see `.nvmrc`)
- **pnpm** (`corepack enable` or `npm install -g pnpm`)
- **PostgreSQL** installed locally with a database named `nitya_kirana`

## First-Time Setup

1. Create the local PostgreSQL database (if not already created):

   ```sql
   CREATE DATABASE nitya_kirana;
   ```

2. Copy `.env.example` to `.env` and fill in your local PostgreSQL password and secrets:

   ```bash
   cp .env.example .env
   ```

3. Install dependencies:

   ```bash
   pnpm install
   ```

4. Generate the Prisma client and apply database migrations:

   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```

## Running the Application

```bash
# Development (watch mode + pretty logs + Swagger at /docs)
pnpm dev

# Production build & start
pnpm build
pnpm start:prod
```

- API base URL: `http://localhost:3000/api/v1`
- Swagger docs (non-production only): `http://localhost:3000/docs`
- Health endpoints:
  - `GET /api/v1/health/live`
  - `GET /api/v1/health/ready`

## Testing & Code Quality

```bash
# Unit tests
pnpm test

# End-to-end tests (requires local PostgreSQL & .env)
pnpm test:e2e

# Lint & format
pnpm lint
pnpm format
```

## Folder Structure

```text
├── prisma/                 # Prisma schema & SQL migrations
├── src/
│   ├── common/             # Request-ID middleware, exception filter, response-time interceptor, money helper
│   ├── config/             # Zod-validated environment configuration
│   ├── health/             # Liveness & readiness endpoints
│   ├── modules/            # Feature module placeholders (auth, users, shops, catalog, orders, quotes, payments, notifications, whatsapp, admin)
│   ├── prisma/             # PrismaModule & PrismaService
│   ├── app.module.ts       # Root NestJS module
│   └── main.ts             # Application bootstrap (Helmet, CORS, ValidationPipe, versioning, Swagger)
├── test/                   # End-to-end tests
├── .env.example            # Environment variable template
├── .nvmrc                  # Node.js version (22)
├── AGENTS.md               # Engineering rules for AI & contributors
└── README.md
```

## Environment Variables

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | Runtime environment (`development`, `test`, `production`) | `development` |
| `PORT` | Yes | HTTP server port (`1`-`65535`) | `3000` |
| `DATABASE_URL` | Yes | PostgreSQL connection string | `postgresql://postgres:YOUR_PASSWORD@localhost:5432/nitya_kirana` |
| `CORS_ORIGINS` | Yes | Comma-separated allowed CORS origins | `http://localhost:3000,http://localhost:5173` |
| `LOG_LEVEL` | Yes | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) | `debug` |
| `JWT_ACCESS_SECRET` | Yes | Access token signing secret (min 32 chars) | `replace-with-at-least-32-chars-access-secret-key` |
| `JWT_REFRESH_SECRET` | Yes | Refresh token signing secret (min 32 chars) | `replace-with-at-least-32-chars-refresh-secret-key` |
| `JWT_ACCESS_TTL` | Yes | Access token lifetime | `15m` |
| `JWT_REFRESH_TTL` | Yes | Refresh token lifetime | `30d` |
| `STORAGE_DIR` | No | Local private file storage directory (default `./storage/private`) | `./storage/private` |
| `ADMIN_PHONE` | Seed only | Admin phone for `pnpm db:seed:admin` | `+919000000001` |
| `ADMIN_PASSWORD` | Seed only | Admin password for `pnpm db:seed:admin` | `replace-with-strong-admin-password` |

### Seeding the First Admin

Set `ADMIN_PHONE` and `ADMIN_PASSWORD` in `.env`, then run:

```bash
pnpm db:seed:admin
```

### Roles Reference Data

Roles are stored in the `roles` table (`1=CUSTOMER`, `2=SHOPKEEPER`, `3=ADMIN`) and loaded on startup by `RolesService` (`src/core/roles/`). Application code references role codes (`ROLE_CODES`), while PostgreSQL enforces role integrity via `users.role_id`, composite foreign keys `(user_id, role_id)`, and `CHECK` constraints on profile tables.

## Feature Build Order

1. **Auth & Users** — Phone/OTP login, JWT access/refresh tokens, RBAC guards, customer & shop owner profiles
2. **Shops & Catalog** — Kirana store onboarding, PostGIS serviceability, inventory & pricing in integer paise
3. **Quotes & Orders** — List-to-bill quoting, cart/order lifecycle, non-destructive cancellation
4. **Payments** — COD/UPI/gateway payment intents, signature-verified idempotent webhooks, refunds
5. **Notifications & WhatsApp** — Transactional alerts and WhatsApp list-based ordering
6. **Admin** — Shop verification, dispute resolution, platform operations
