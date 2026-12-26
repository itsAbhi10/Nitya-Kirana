# Nitya-Kirana Shop App — Engineering Rules

Every future AI session and contributor must follow these rules strictly:

1. **Thin `app/` routes, feature-isolated `src/`.** Expo Router files live under `app/` and stay thin, delegating logic to `src/features/{auth,onboarding,shop}`. Features must not import from each other except via `src/components/` and `src/lib/`.
2. **Single routing gate.** All auth and shop-status routing lives in `app/_layout.tsx` driven strictly by server `shop.status` (`GET /shopkeeper/shop/me`).
3. **Generated API types only.** Never hand-write backend request/response types. Run `pnpm api:types` against the backend's `/docs-json` to update `src/api/schema.d.ts`, and commit the generated file.
4. **Tokens & PII security.**
   - Store tokens only in `expo-secure-store`. Never store passwords on disk.
   - Never log passwords, tokens, full phone numbers, or licence numbers.
   - Never put tokens in URLs.
5. **All user-facing text in `src/i18n/en.ts`.** Never hard-code user-facing strings in screens or components (prepares for Hindi localization).
6. **File uploads & viewing.**
   - Resize images (longest side max `1600` px) and compress to JPEG (~`0.7`), and enforce `< 5 MB` before upload.
   - Download private documents with the bearer token to `expo-file-system` cache and clear cached files on logout.
7. **Tests & quality.** Keep `pnpm typecheck`, `pnpm lint`, and `pnpm test` green.
8. **No unprompted Git commands.** Do not run `git` commands unless explicitly asked.
