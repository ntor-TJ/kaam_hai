# @workspace/db

Drizzle ORM schema, migrations, and seed for Kaam Hai. Exports the `db` client,
every table + inferred types, `seedReferenceData()`, and `applyMigrations()`.

## Drivers
- **node-postgres** (default) — set `DATABASE_URL`.
- **PGlite** (embedded Postgres, WASM) — set `DB_DRIVER=pglite` (optional `PGLITE_DIR` to persist).
  Used by local dev and the e2e harness; no server required.

## Schema
One model (or closely-related group) per file in `src/schema/*`, re-exported by `schema/index.ts`:
users, otp/refresh tokens, trades, localities, worker/contractor/owner profiles, gangs, jobs,
applications, saved_jobs, attendance, wallet_ledger + payouts, ratings, projects + quotations,
notifications, device_tokens, messaging (conversations/messages), reports, audit_logs.

Conventions: FKs by convention, indexes on hot paths, **paise** (bigint) for money, masked-Aadhaar
only, soft-delete + audit for DPDP.

## Commands
```bash
# apply schema to a real DB (dev):
pnpm --filter @workspace/db run push
# generate a SQL migration from the schema (offline):
pnpm --filter @workspace/db exec drizzle-kit generate --dialect postgresql --schema ./src/schema/index.ts --out ./drizzle
```
Generated SQL migrations live in `drizzle/` and are applied by `applyMigrations()` (used with the
PGlite driver in the e2e harness).
