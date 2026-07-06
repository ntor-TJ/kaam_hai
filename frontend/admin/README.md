# Kaam Hai — Admin Command Center

A standalone web SPA (Vite + React) for trust, safety & operations. It reuses the
workspace's **generated typed API client** (`@workspace/api-client-react`) — the
same hooks the mobile app uses — so it's always in sync with the OpenAPI contract.

## Run
```bash
# from repo root: start the API first (needs a DB — or DB_DRIVER=pglite)
pnpm --filter @workspace/api-server run dev

# then the admin app, pointing at the API:
VITE_API_URL=http://localhost:5000 pnpm --filter @workspace/admin run dev
# open http://localhost:5174
```
Sign in with **phone OTP, role = admin**. In dev the OTP code is shown on screen;
in production only `ADMIN_PHONES`-allowlisted numbers can sign in as admin.

## Sections
- **Overview** — live KPIs (users by role, jobs/open, applications, hires), a
  **fill-rate ring**, role-distribution bars, and marketplace signals (`/admin/stats`).
- **Verifications** — KYC queue; approve/reject (`/admin/verifications`).
- **Reports** — abuse reports + one-click **suspend** (`/admin/reports`, `/admin/users/:id/suspend`).
- **Fraud** — device tokens shared across accounts (`/admin/fraud/duplicate-devices`).

Auth token is stored in `localStorage`; a 401 clears it and forces re-login.
Build: `pnpm --filter @workspace/admin run build` (CI/Linux).
