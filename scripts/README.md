# @workspace/scripts

Workspace utility scripts.

| Script | What it does |
|---|---|
| `pnpm --filter @workspace/scripts run seed` | Seed trades + Hyderabad localities (needs `DATABASE_URL`, or `DB_DRIVER=pglite`) |
| `pnpm --filter @workspace/scripts run drive-flow` | **End-to-end smoke test** |

## drive-flow (the e2e harness)
`src/drive-flow.ts` boots the **real Express app in-process** against an embedded PGlite Postgres,
migrates + seeds, then drives the full S1–S10 loop over HTTP with ~90 assertions:
health → edge-cases (404/401/400 envelope) → auth → profile/KYC → post job → ranked nearby → apply
→ hire → attendance (geofence/OT/earnings) → wallet (advance/settlement/invariant) → ratings → chat
→ owner estimate/quotations → admin (stats/verify/suspend/users/jobs/payouts/audit) → DPDP export/erasure.

```bash
DB_DRIVER=pglite NODE_ENV=development LOG_LEVEL=silent tsx scripts/src/drive-flow.ts
# Windows: prefix ESBUILD_BINARY_PATH=<win32 esbuild.exe>
```
Exits non-zero on any failed assertion — it's the correctness gate in CI.
