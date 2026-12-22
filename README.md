# HopKid CRM admin panel

React 19, TypeScript and Vite. It is a browser app: it has no database of its own and reads and
writes everything through `Hopkid-backend` at `/api/v1/crm`. The Prisma schema belongs in the backend.
Here, the matching Zod schemas in `src/schemas` describe what the API returns.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server on port 5174, proxying `/api` to `VITE_BACKEND_PROXY_TARGET` (default: the live API) |
| `npm run typecheck` | TypeScript only |
| `npm test` | Route and schema tests |
| `npm run build` | Type check and production build |

Build-time settings: `VITE_API_BASE_URL`, ending in `/api/v1/crm`.

## Layout

```
src/
  app/        App shell: routes.tsx, navigation.ts (sidebar), RequireAuth, layout/
  features/   One folder per area, each with api.ts, pages/ and, where needed, components/
  schemas/    Zod schemas and the types inferred from them, one file per domain
  shared/     api/ (HTTP client), components/, context/, lib/, logging/
tests/
```

## Conventions

- Pages call their feature's `api.ts`. Only `api.ts` files and `shared/api` know endpoint paths.
- `http.get(path, schema)` validates the response. A mismatch is logged as `SCHEMA_MISMATCH` and the raw
  data is used, so a backend change cannot blank a screen.
- When a table column and a screen use different names, map them in the schema, not in the page.
- A new screen needs an entry in `app/routes.tsx` and, to appear in the sidebar, in `app/navigation.ts`.
  `tests/routes.test.ts` fails if a sidebar link has no page.
