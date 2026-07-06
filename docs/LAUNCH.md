# Kaam Hai — Hyderabad Beta Launch & Scale-out Playbook

> Goal: a controlled beta at **3–5 real labour addas** in Hyderabad that proves the core loop
> — *contractor posts → worker within 10 km applies → hired → attends → paid* — with real users.
> Success = time-to-hire under an hour at a seeded adda, and a positive first weekly settlement.

---

## 1. Release pipeline & builds
- **CI** (`.github/workflows/ci.yml`): install → codegen → typecheck → **e2e smoke** (PGlite) on every PR; a separate Python job import-checks the AI service.
- **Mobile builds** (EAS, `frontend/mobile/eas.json`):
  - `development` — dev client, `EXPO_PUBLIC_API_URL=http://localhost:5000`.
  - `preview` — internal distribution (TestFlight / Play internal testing), staging API.
  - `production` — store builds, `https://api.kaamhai.in`, auto-incrementing versions.
  - App id: **`in.kaamhai.app`** (iOS + Android). Locales declared: te, hi, ur, en.
- **Backend/AI deploy**: Docker (API `backend/api-server`, AI `ai-service/Dockerfile`); autoscale target already in `.replit`. Provision Postgres (+ PostGIS in Phase 2), Redis, MSG91, Razorpay, Cloudinary, Ably, FCM/WhatsApp.

## 2. Store listings (localize before submission)
Wordmark stays **Kaam Hai** in all locales; descriptions localized (te → hi → ur → en priority).

| Field | English (fill te/hi/ur likewise) |
|---|---|
| Name | Kaam Hai |
| Subtitle | Construction jobs & workers near you |
| Keywords | mason, mestri, labour, adda, construction job, daily wage, contractor, Hyderabad |
| Short desc | Find daily-wage construction work near you, or hire verified workers in minutes. |
| Description | Kaam Hai connects Hyderabad's construction workers, contractors and building owners. Workers see verified jobs within a few km with transparent day-rates, apply in one tap, mark attendance on-site, and get paid to UPI. Contractors post jobs and hire nearby available workers. Owners get an AI cost estimate and compare contractor quotes. Supports Telugu, Hindi, Urdu & English. |

- Privacy policy + data-safety form: declare location, phone, photo, Aadhaar (masked), payment. Link the **DPDP** data-export/delete features (`/me/export`, `DELETE /me`).

## 3. Field onboarding (solving cold-start)
The chicken-and-egg is solved **supply-first at physical addas**, then seeding demand.
- **Target addas (v1):** Kukatpally, Miyapur, LB Nagar, Uppal, Mehdipatnam (all `isAdda` in seed).
- **Agent flow:** field agent at the naka at 6–8 AM installs the app with a worker, sets Telugu/Urdu, captures phone OTP, trade(s), day-rate, availability + location, and (optionally) Aadhaar for the trust badge. Target **~500 workers/adda**.
- **QR posters** at each naka linking to the Play/App Store + a WhatsApp help number.
- **Demand seed:** onboard contractors via CREDAI Hyderabad / Telangana Builders Federation; agents can post the first few real jobs so the worker feed isn't empty on day one.
- **Trust:** push Aadhaar + e-Shram + BOCW verification (admin queue) so early workers carry badges.

## 4. Support & operations
- **Support channel:** a WhatsApp Business number (workers live on WhatsApp) + in-app Help. FAQ in te/hi/ur/en.
- **Incident runbook:** health = `/healthz`, readiness = `/readyz` (DB check). On 5xx spike or `/readyz` failing → page on-call; check DB connections, MSG91/Razorpay status, recent deploy. Rollback = redeploy previous image.
- **On-call:** 1 primary during beta hours (6 AM–9 PM IST); escalation to eng lead.
- **Money path:** watch payout failures (`payouts.status=failed`), reconcile against Razorpay; every advance/payout is audit-logged.

## 5. Analytics funnel & KPIs
- **Funnel** (`frontend/mobile/lib/analytics.ts`, provider-swappable): `app_open → language → role → signed_in → profile_completed → job_viewed → applied → hired → checked_in → paid` (owner: `quotation_submitted`).
- **North-star:** filled jobs / posted jobs (**fill-rate**, in `/admin/stats`).
- **Watch:** time-to-first-hire, applications-per-job, DAU by adda, weekly settled ₹, worker D7 retention, verification completion rate.
- **Ops dashboard:** `/admin/stats` (users by role, jobs/open, applications, hires, fill-rate, payouts total, open reports).

## 6. Environments & secrets
Required per environment (never in repo): `DATABASE_URL`, `JWT_SECRET`, `MSG91_AUTHKEY`/`MSG91_TEMPLATE_ID`, `RAZORPAYX_KEY_ID`/`_SECRET`/`_ACCOUNT_NUMBER`, `RAZORPAY_WEBHOOK_SECRET`, `CLOUDINARY_*`, `ABLY_API_KEY`, `EXPO_PUSH_ENABLED`, `AI_SERVICE_URL`, `ADMIN_PHONES`, `GEOFENCE_METERS`.

## 7. Scale-out prep (extract at the seams — no domain rewrite)
The monolith is already seam-ready:
- **Event bus** (`backend/api-server/src/lib/events.ts`) exposes `setExternalPublisher()`. To extract **Notifications** (or **Matching**) into its own service: register a Redis Streams publisher (`emit → XADD events:<name>`), disable the in-process handler in the API, and run the extracted service consuming the stream. `emit()` call sites don't change.
- **Matching** (`GET /jobs/nearby`) is the first CPU/scale candidate; swap the bounding-box + Haversine for **PostGIS `ST_DWithin` + GiST** (already noted in the schema) before extraction.
- **Payments** stays isolated (audit/PCI) — extract with the ledger + Razorpay client.
- **Ops:** managed Postgres with PITR backups; migration policy (`drizzle` migrations, forward-only in prod, `db push` only in dev); blue/green or canary deploys; Sentry + alerting on `/readyz`.

## 8. Go / no-go launch checklist
- [ ] Prod Postgres provisioned; migrations applied; reference data seeded (trades + addas).
- [ ] MSG91 DLT template approved; OTP delivers to a real Hyderabad number.
- [ ] Razorpay payouts live (small real payout tested end-to-end); webhook signature verified.
- [ ] Cloudinary uploads working (profile photo, license).
- [ ] Push (FCM/Expo) + WhatsApp alerts delivering.
- [ ] Store builds approved (internal testing); te/hi/ur/en listings + privacy policy live.
- [ ] `/admin` reachable by allowlisted admin phones only; verification queue staffed.
- [ ] Support WhatsApp + FAQ live; on-call scheduled; runbook shared.
- [ ] Analytics funnel events landing in the provider.
- [ ] Field agents trained; QR posters printed for 3–5 addas.

## 9. Post-launch (first 2 weeks)
Daily standup on the funnel + fill-rate by adda; fix the biggest drop-off. Weekly KPI review →
groom the Phase-2 backlog (voice-first UX, WhatsApp job alerts, gang/mukadam hiring polish,
insurance/loans, material marketplace).
