# Nitya-Kirana Admin Web — Engineering Rules

Every future AI session and contributor must follow these rules strictly:

1. **Strict feature isolation.** Feature folders live under `src/features/{auth,dashboard,shops,customers}` and hold their own pages, hooks, components, and tests. Features must never import from each other—share UI or utilities only via `src/components/` and `src/lib/`.
2. **Generated API types only.** Never hand-write backend response or request types. Run `pnpm api:types` against the backend's `/docs-json` to update `src/api/schema.d.ts`, and commit the generated file.
3. **Token & PII security.**
   - Store the access token in memory only (`src/api/token-store.ts`). Never put tokens in `localStorage`, URLs, or logs.
   - Store the refresh token in `sessionStorage` only (cleared when the tab closes).
   - Never log tokens, passwords, or personal data. Display masked phone numbers exactly as returned by the API.
   - Never load third-party analytics or tracking scripts.
4. **Private document streaming.** Fetch documents with the `Authorization: Bearer` header, convert to an object `Blob` URL for display (`<img>` or `<object>`/`<iframe>`), and always revoke the `Blob` URL when the viewer closes or unmounts.
5. **No admin registration UI.** Admins are seeded by the backend (`pnpm db:seed:admin`), never registered through the web UI.
6. **Tests & quality.** Add or update unit/component tests with every change. Keep `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` green.
7. **No unprompted Git commands.** Do not run `git` commands unless explicitly asked.
