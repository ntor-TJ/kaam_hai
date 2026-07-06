# Kaam Hai

Connecting India's construction workforce — a mobile-first marketplace linking construction
**workers**, **contractors** and **building owners**, launching in **Hyderabad**. Full plan:
[docs/ARCHITECTURE_AND_ROADMAP.md](docs/ARCHITECTURE_AND_ROADMAP.md).

## Run & Operate

- `pnpm install` — install all workspace deps
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks + Zod from `openapi.yaml`
- `pnpm --filter @workspace/db run push` — push DB schema (needs `DATABASE_URL`)
- `pnpm --filter @workspace/scripts run seed` — seed trades + Hyderabad localities (needs `DATABASE_URL`)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port from `PORT`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- Required env: `DATABASE_URL`, `PORT`, `JWT_SECRET` (prod). Optional: `OTP_*`, `MSG91_*`.

### Embedded database (no Postgres server needed)
Set `DB_DRIVER=pglite` to run against an in-process Postgres (PGlite, WASM). Use
`PGLITE_DIR=./.devdata` to persist to disk, or omit for in-memory.
- Generate DDL once: `pnpm --filter @workspace/db exec drizzle-kit generate --dialect postgresql --schema ./src/schema/index.ts --out ./drizzle`
- **End-to-end smoke test** (migrates + seeds + boots the API + drives the S1–S4 loop):
  `DB_DRIVER=pglite NODE_ENV=development tsx scripts/src/drive-flow.ts`
- Windows note: the repo pins esbuild to a Linux build, so on Windows prefix commands that
  compile TS (tsx, drizzle-kit, orval) with `ESBUILD_BINARY_PATH=<path to win32 esbuild.exe>`.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (modular monolith — layered, extract-to-microservice at the seams)
- DB: PostgreSQL + Drizzle ORM (PostGIS is a Phase-2 geo optimization; MVP uses lat/lng + Haversine)
- Validation: Zod, `drizzle-zod`
- API codegen: Orval (OpenAPI → React Query hooks + Zod)
- Mobile: Expo + expo-router, React Query, i18n (Telugu/Hindi/Urdu-first)
- AI (planned): separate Python/FastAPI service
- Build: esbuild (ESM bundle)

## Where things live

- **DB schema (source of truth):** `database/db/src/schema/*` (one model per file)
- **API contract (source of truth):** `api/api-spec/openapi.yaml` → generates `api/api-client-react` + `api/api-zod`
- **Backend modules:** `backend/api-server/src/modules/{auth,profile,catalog,jobs}` (layered)
- **Shared HTTP/error/event helpers:** `backend/api-server/src/lib/{http,events}.ts`
- **Mobile app:** `frontend/mobile` (i18n in `hooks/useTranslation.ts`)
- **Admin web app:** `frontend/admin` (Command Center — Vite + React, reuses the typed client)
- **AI service (Python/FastAPI):** `ai-service/` (cost/material estimator; Node `/estimate` proxies via `AI_SERVICE_URL`)
- **Seed data:** `scripts/src/seed.ts` · **e2e harness:** `scripts/src/drive-flow.ts`

## Architecture decisions

- **Modular monolith first**, not microservices — bounded contexts are modules now, services later
  behind the in-process event bus (`lib/events.ts`) with no domain rewrite.
- **Node/TS for transactional services** (end-to-end type sharing with mobile via codegen);
  **Python only for AI**.
- **Wedge-first**: geo-matching + trust + attendance/payment. Owner quotations & AI are Phase 2+.
- **Wallet amounts in paise** (integer) to avoid float drift; **advance/peshgi** is a first-class ledger type.
- **No raw Aadhaar stored** — masked value + verification token only (DPDP Act).

## Product

Role-based flows for Worker / Contractor / Owner. Core loop: contractor posts a job → nearby
verified workers apply → contractor hires → attendance tracked → UPI payout + verified ratings.
Differentiator: digitizing the Hyderabad **labour adda** (available-now-nearby board), gang/mukadam
hiring, and WhatsApp-based alerts.

## User preferences

- Target market v1: **Hyderabad** (GHMC + HMDA). Language priority: **Telugu → Hindi/Urdu → English**.

## Gotchas

- The OpenAPI spec title must stay `Api` (Orval output paths depend on it).
- Keep `.npmrc` `minimumReleaseAge` (supply-chain guard). Do not disable.
- After editing `openapi.yaml`, run codegen before typechecking dependents.
- Route request bodies are validated with local Zod today; migrate to generated `api-zod` validators once codegen runs.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- Full strategy, domain model, and roadmap: [docs/ARCHITECTURE_AND_ROADMAP.md](docs/ARCHITECTURE_AND_ROADMAP.md)
