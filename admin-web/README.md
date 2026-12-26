# Nitya-Kirana Admin Web

Desktop-first admin web portal for **Nitya-Kirana** to review, approve, reject, suspend, and reactivate Kirana shops, inspect private licence documents, and view customer accounts.

> **No Admin Registration:** Admin accounts are created exclusively via the backend seed (`pnpm db:seed:admin` in `../backend`). There is no self-registration page in this app.

## Prerequisites

- **Node.js 22 LTS**
- **pnpm**
- Running **Nitya-Kirana Backend** (`../backend`) with PostgreSQL

## Backend CORS & Setup

Ensure `../backend/.env` allows the Vite dev server origin:

```env
CORS_ORIGINS=http://localhost:5173
```

## First-Time Setup

```bash
cp .env.example .env
pnpm install
pnpm dev
```

Open `http://localhost:5173`.

## Regenerating OpenAPI Types

With the backend running (serving OpenAPI JSON at `VITE_API_DOCS_URL`, default `http://localhost:3000/docs-json`):

```bash
pnpm api:types
```

This updates `src/api/schema.d.ts` (committed to the repository).

## Scripts

```bash
pnpm dev         # Start Vite dev server (port 5173)
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint check
pnpm format      # Prettier format
pnpm test        # Vitest + React Testing Library
pnpm build       # Production build
```

## Recommended Production Content-Security-Policy (CSP)

Serve the production bundle with a strict CSP header (or meta tag) limiting `connect-src` to your API origin and disallowing inline scripts:

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:;
object-src 'self' blob:;
frame-src 'self' blob:;
connect-src 'self' http://localhost:3000;
base-uri 'self';
form-action 'self';
```
