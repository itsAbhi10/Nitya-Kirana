# Nitya-Kirana Shop App (React Native / Expo)

Mobile app for **Nitya-Kirana** shop owners: registration (4-step wizard with optional licence document upload), login, document upload/replacement, approval-status tracking, rejection fixes & resubmission, and account overview.

## Prerequisites

- **Node.js 22 LTS**
- **pnpm** (uses `.npmrc` with `node-linker=hoisted`)
- Running **Nitya-Kirana Backend** (`../backend`)

## API URL Configuration

Copy `.env.example` to `.env`:

- **Android Emulator:** `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1`
- **Physical Phone (Expo Go on same Wi-Fi):** `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3000/api/v1`
- **Support Contact:** `EXPO_PUBLIC_SUPPORT_PHONE=+919000000000`

## First-Time Setup & Running

```bash
cp .env.example .env
pnpm install
pnpm start
```

Press `a` for Android emulator or scan the QR code with Expo Go.

## Regenerating OpenAPI Types

With the backend running at `EXPO_PUBLIC_API_DOCS_URL` (default `http://localhost:3000/docs-json`):

```bash
pnpm api:types
```

This updates `src/api/schema.d.ts` (committed to the repo).

## Scripts

```bash
pnpm start       # Start Expo dev server
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint check
pnpm format      # Prettier format
pnpm test        # Jest + React Native Testing Library
```
