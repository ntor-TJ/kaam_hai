# @workspace/api-server

The Kaam Hai API — Express 5, a **modular monolith** organized layered and
extract-at-the-seams. TypeScript, Drizzle ORM, Zod validation.

## Run
```bash
# real Postgres:
DATABASE_URL=… PORT=5000 JWT_SECRET=… pnpm --filter @workspace/api-server run dev
# embedded Postgres (no server):
DB_DRIVER=pglite NODE_ENV=development PORT=5000 tsx backend/api-server/src/index.ts
```
Build (bundled ESM via esbuild): `pnpm --filter @workspace/api-server run build`.

## Layout
```
src/
  app.ts            # express app: security headers, cors, json(1mb), router, 404 + error handler
  index.ts          # server bootstrap (reads PORT)
  config.ts         # validated env access (fail-fast in prod)
  lib/
    http.ts         # HttpError + helpers (badRequest/unauthorized/…), parse(), errorHandler
    events.ts       # in-process domain event bus (+ setExternalPublisher seam)
    rateLimit.ts    # in-memory fixed-window limiter (Redis-swappable)
    person.ts       # resolve display name/photo across profile tables
    logger.ts       # pino
  middlewares/
    auth.ts         # requireAuth (JWT + account-status check), requireRole
    security.ts     # baseline security headers
  modules/<domain>/ # auth, profile, catalog, jobs, applications, attendance,
                    # payments, ratings, messaging, projects, notifications,
                    # uploads, account, admin — each: routes + services
  routes/index.ts   # mounts every module router under /api
```

## Conventions
- **Every input** goes through `parse(zodSchema, req.body|query|params)`; every protected route
  through `requireAuth` (+ `requireRole`). Errors use the shared `{ error, message }` envelope
  (see [`docs/API.md`](../../docs/API.md)).
- **Domain events** (`emit(...)`) fan out to notifications in-process; the same emit becomes a
  Redis publish when a context is extracted.
- **Providers are swappable via env**: OTP SMS (MSG91), payouts (RazorpayX), media (Cloudinary),
  push (Expo), AI estimate (`AI_SERVICE_URL`) — all fall back to dev stubs.
- Money is stored in **paise**; geo uses lat/lng + Haversine (PostGIS is a Phase-2 swap).
