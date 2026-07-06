# Kaam Hai — काम है

**Connecting India's construction workforce.** A mobile-first marketplace linking construction
**workers**, **contractors**, and **building owners**, launching in **Hyderabad**. It digitizes the
labour *adda*: a contractor opens the app at 6 AM, sees verified available masons/helpers within a
few km at transparent day-rates, hires in a tap, and attendance + UPI payment are tracked.

> **Status:** the full product (S1–S10) is built and **verified end-to-end** by an in-process
> harness that boots the real API against an embedded Postgres and asserts ~90 checks across the
> whole loop. Typecheck is green on every package. What remains is production infra + field launch
> (see [`docs/LAUNCH.md`](docs/LAUNCH.md)).

---

## What's inside

| Path | Package | What it is |
|---|---|---|
| [`frontend/mobile`](frontend/mobile) | `@workspace/mobile` | Expo / React Native app (worker, contractor, owner) |
| [`frontend/admin`](frontend/admin) | `@workspace/admin` | Admin Command Center — web SPA (ops, trust & safety) |
| [`frontend/mockup-sandbox`](frontend/mockup-sandbox) | `@workspace/mockup-sandbox` | shadcn/ui design sandbox |
| [`backend/api-server`](backend/api-server) | `@workspace/api-server` | Express 5 API (modular monolith) |
| [`api/api-spec`](api/api-spec) | `@workspace/api-spec` | **OpenAPI contract** (source of truth) + Orval codegen |
| [`api/api-client-react`](api/api-client-react) | `@workspace/api-client-react` | Generated typed React-Query hooks (mobile + admin) |
| [`api/api-zod`](api/api-zod) | `@workspace/api-zod` | Generated Zod schemas |
| [`database/db`](database/db) | `@workspace/db` | Drizzle schema, migrations, seed |
| [`ai-service`](ai-service) | (Python) | FastAPI cost/material estimator |
| [`scripts`](scripts) | `@workspace/scripts` | seed + `drive-flow` e2e harness |

## Stack
pnpm workspaces · Node 24 · TypeScript 5.9 · Express 5 · PostgreSQL + Drizzle ORM · Zod ·
Orval (OpenAPI→client) · Expo/React Native + React Query · Python/FastAPI (AI) · esbuild.

## Architecture
- **Modular monolith, layered, extract-at-the-seams.** Each bounded context is a module under
  `backend/api-server/src/modules/*` (auth, profile, catalog, jobs, applications, attendance,
  payments, ratings, messaging, projects, notifications, uploads, account, admin), organized as
  Presentation → Application → Domain → Infrastructure. An in-process **event bus**
  (`lib/events.ts`) is the seam: register a Redis-Streams publisher to split Notifications/Matching
  into their own service with no call-site change.
- **Contract-first.** Edit `api/api-spec/openapi.yaml`, run codegen, and the same typed client
  flows to both the mobile app and the admin web app — no drift.
- **Node core + Python AI.** Transactional services are Node/TS (end-to-end type sharing);
  the estimator lives in `ai-service` and Node's `/estimate` proxies to it (identical local fallback).

See [`docs/ARCHITECTURE_AND_ROADMAP.md`](docs/ARCHITECTURE_AND_ROADMAP.md) for the domain model and
[`docs/SPRINT_PLAN.md`](docs/SPRINT_PLAN.md) for the delivered sprint-by-sprint checklist.

## Quick start

```bash
pnpm install
```

### Run the whole thing (no Postgres server needed)
The DB has an **embedded Postgres** mode (PGlite, WASM) — great for local dev and CI.

```bash
# End-to-end smoke test: migrates + seeds + boots the API + drives S1–S10 with assertions
DB_DRIVER=pglite NODE_ENV=development tsx scripts/src/drive-flow.ts
```

### Run the API against a real Postgres
```bash
# 1. env: DATABASE_URL=postgres://…  PORT=5000  JWT_SECRET=…
pnpm --filter @workspace/db run push                 # apply schema (dev)
pnpm --filter @workspace/scripts run seed            # trades + Hyderabad localities
pnpm --filter @workspace/api-server run dev          # start the API
```

### Run the apps
```bash
# Mobile (Expo)
pnpm --filter @workspace/mobile run dev              # set EXPO_PUBLIC_API_URL for devices

# Admin Command Center (web)
VITE_API_URL=http://localhost:5000 pnpm --filter @workspace/admin run dev   # http://localhost:5174

# AI service (Python)
cd ai-service && pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

### Regenerate the API client after editing the contract
```bash
pnpm --filter @workspace/api-spec run codegen
```

## Verify
```bash
pnpm run typecheck    # all packages
# e2e (embedded DB):
DB_DRIVER=pglite NODE_ENV=development tsx scripts/src/drive-flow.ts
```
CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs install → codegen → typecheck → e2e
on every PR, plus a Python import-check of the AI service.

## Environment variables
| Var | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | api, db | Postgres connection string (prod) |
| `DB_DRIVER=pglite` | db | Embedded Postgres for dev/CI (with optional `PGLITE_DIR`) |
| `PORT` | api | API server port |
| `JWT_SECRET` | api | Required in prod (dev has a default) |
| `ADMIN_PHONES` | api | Comma-separated admin allowlist (prod) |
| `GEOFENCE_METERS` | api | Attendance check-in radius (default 250) |
| `MSG91_AUTHKEY` / `MSG91_TEMPLATE_ID` | api | OTP SMS (India) |
| `RAZORPAYX_KEY_ID` / `_SECRET` / `_ACCOUNT_NUMBER`, `RAZORPAY_WEBHOOK_SECRET` | api | UPI payouts |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | api | Media uploads |
| `EXPO_PUSH_ENABLED` | api | Enable Expo push dispatch |
| `AI_SERVICE_URL` | api | Python estimator (falls back to local) |
| `EXPO_PUBLIC_API_URL` | mobile | API base URL for device builds |
| `VITE_API_URL` | admin | API base URL for the admin web app |

## API & errors
See [`docs/API.md`](docs/API.md) — 74 endpoints by domain, the standard `{ error, message }` error
envelope, status codes, and the machine error-code table.

## Conventions
- **Contract is truth**: change `openapi.yaml` first, then `codegen`. Keep the title `Api`.
- **Money in paise** (integer) end-to-end; **`advance` (peshgi)** is a first-class ledger entry.
- **No raw Aadhaar** stored — masked value + verification token only (DPDP Act 2023).
- Keep `.npmrc` `minimumReleaseAge` (supply-chain guard).
- **Windows note:** the repo pins Linux-only esbuild/rollup binaries, so on Windows prefix
  TS-compiling commands (tsx, drizzle-kit, orval, vite) with
  `ESBUILD_BINARY_PATH=<win32 esbuild.exe>`. Everything runs natively on Linux/CI.

## License
MIT.
