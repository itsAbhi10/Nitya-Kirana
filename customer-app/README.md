# Nitya-Kirana Customer App

Native mobile customer application for **Nitya-Kirana**, a hyperlocal grocery marketplace for India. Built with Expo (managed workflow), React Native, TypeScript (strict), Expo Router, Zustand, TanStack Query, React Hook Form, Zod, Axios, and `expo-secure-store`.

## Prerequisites

- Node.js 20+ (tested on Node 22)
- `pnpm`
- Expo Go or an Android Emulator / iOS Simulator

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Configure environment variables:
   Copy `.env.example` to `.env` if needed:
   ```bash
   EXPO_PUBLIC_API_URL=http://10.0.2.2:3000
   ```

### Networking Notes (Local Backend)

- **Android Emulator:** Use `http://10.0.2.2:3000` (maps to `localhost:3000` on your host machine).
- **Physical Phone (Expo Go on same Wi-Fi):** Replace `10.0.2.2` with your computer's LAN IP address, e.g. `http://192.168.1.25:3000`.
- Do not include `/api/v1` in `EXPO_PUBLIC_API_URL`; the app appends `/api/v1` automatically in `src/core/config/env.ts`.

## Scripts

- `pnpm start` — Start the Expo dev server
- `pnpm android` — Open on Android emulator/device
- `pnpm ios` — Open on iOS simulator/device
- `pnpm lint` — Run ESLint (`expo lint`)
- `pnpm typecheck` — Run TypeScript typechecking (`tsc --noEmit`)
- `pnpm test` — Run Jest + React Native Testing Library tests

## Folder Structure

```text
app/                              Thin Expo Router route files & root auth gate
src/
  core/
    config/env.ts                 Reads EXPO_PUBLIC_API_URL
    http/apiClient.ts             Axios instance + Bearer attach + single-flight 401 refresh
    http/errorMessages.ts         Centralized backend error code -> friendly message mapping
    storage/secureStorage.ts      expo-secure-store wrapper for tokens
    theme/                        Shared colors, spacing, typography
    ui/                           Reusable Button, TextInput, Screen, Loader, Toast
  features/
    auth/                         Register, Login, Logout, authStore, zod schemas
    dashboard/                    Customer dashboard greeting, summary cards, empty states
```
