# Kaam Hai — Sprint Plan & Delivery Checklist

Companion to [ARCHITECTURE_AND_ROADMAP.md](ARCHITECTURE_AND_ROADMAP.md). This turns the 5-phase
roadmap into **2-week sprints** with concrete, tickable checklists. Target: a Hyderabad beta of the
"labour-adda" wedge, then trust/money, then owner/AI.

## How to read this
- `[ ]` = to do · `[x]` = done · `[~]` = in progress / partially done.
- Each sprint has a **Goal**, a **Demo** (what we show at review), and checklists grouped
  **Backend / Mobile / Data & DevOps / QA**.
- "DoD" = Definition of Done (applies to every ticket, see below).

## Cadence & team (assumed)
- **Sprint length:** 2 weeks. **Ceremonies:** planning (Mon wk1), daily standup, mid-sprint refinement, review + retro (Fri wk2).
- **Team:** 2 backend, 1–2 mobile, 1 designer/PM, 0.5 QA, 0.5 DevOps. AI service picked up in Sprint 8.
- **Environments:** `local` → `dev` (Replit/CI) → `staging` → `prod`. Feature flags for anything half-built.
- **Indicative calendar** (adjust to your actual start):

| Sprint | Theme | Weeks (2026) |
|---|---|---|
| S0 | Foundations | Jul 07 – Jul 18 |
| S1 | Auth & onboarding (live) | Jul 21 – Aug 01 |
| S2 | Profiles & verification | Aug 04 – Aug 15 |
| S3 | Jobs + nearby matching (the wedge) | Aug 18 – Aug 29 |
| S4 | Applications, hiring & notifications | Sep 01 – Sep 12 |
| S5 | Attendance | Sep 15 – Sep 26 |
| S6 | Wallet & UPI payments | Sep 29 – Oct 10 |
| S7 | Ratings, reputation & chat | Oct 13 – Oct 24 |
| S8 | Owner projects, quotations & AI estimator | Oct 27 – Nov 07 |
| S9 | Admin, trust & safety, hardening | Nov 10 – Nov 21 |
| S10 | Hyderabad beta launch & scale-out prep | Nov 24 – Dec 05 |

## Definition of Done (every ticket)
- [ ] OpenAPI updated first (contract is source of truth) → `codegen` run → types consumed.
- [ ] Zod validation on all inputs; RBAC on all protected routes.
- [ ] Unit tests for domain logic; integration test for the endpoint (happy + 1 failure path).
- [ ] `pnpm run typecheck` green; lint/format clean.
- [ ] i18n: user-facing strings via `t()` (te/hi/ur at minimum); no hardcoded copy.
- [ ] Audit-logged if it touches auth/verification/money.
- [ ] Demoed on a real device/emulator against `dev`; PR reviewed + merged.

---

## Sprint 0 — Foundations  ✅ mostly delivered
**Goal:** Repo, contract, schema, and an auth vertical slice compile and run.
**Demo:** OTP request→verify returns JWTs; typecheck green across packages.

Backend / Contract
- [x] Broad Phase-1 Drizzle schema (`database/db/src/schema/*`).
- [x] OpenAPI Phase-1 core (auth, profile, catalog, jobs, applications).
- [x] Auth/OTP module + JWT (access + rotating refresh) + `requireAuth`/`requireRole`.
- [x] Jobs module incl. `GET /jobs/nearby` (Haversine) + in-process event bus.
- [x] Error handler, config, HTTP helpers.
- [x] App renamed **BuildMitra → Kaam Hai** across source + regenerated clients.

Data & DevOps
- [x] pnpm workspace installs; codegen + typecheck validated.
- [x] CI pipeline (`.github/workflows/ci.yml`): install → codegen → typecheck → e2e smoke on every PR.
- [x] **Embedded dev Postgres** (`DB_DRIVER=pglite`) + generated DDL migrations + shared `seedReferenceData()` — no server needed locally. `DATABASE_URL` path still used in prod (`db push`).
- [ ] Secrets management for `JWT_SECRET`, `MSG91_*`, `DATABASE_URL` (no secrets in repo).
- [ ] Lint + Prettier + a module-boundary lint rule (domain imports nothing outward).

QA
- [x] **End-to-end smoke harness** (`scripts/src/drive-flow.ts`) — migrates + seeds PGlite, boots the real Express app in-process, and asserts the full S1–S8 loop (health → auth → profile+KYC → post job → ranked nearby → apply → dup-guard → hire → auto-fill → notifications → attendance geofence/OT/earnings → advance/settlement/wallet-invariant → verified ratings/reputation → chat unread/read/notify → owner estimate/project/quote/compare/award → search → readiness/report/admin-stats/verify/suspend/RBAC/DPDP-export/erasure → save). **All 60+ checks pass.**
- [ ] Broaden to Vitest + failure-path cases + MSW for mobile.

---

## Sprint 1 — Auth & onboarding (live)
**Goal:** A real user picks language + role, logs in by phone OTP, lands on their home stack.
**Demo:** Fresh install → Telugu → Worker → OTP → worker home, session persists across restart.

Backend
- [x] Integrate **MSG91** SMS provider behind `SmsProvider` (env-selected); console provider for dev.
- [x] OTP hardening: per-phone rate limit + attempt lockout + **per-IP limit** (`lib/rateLimit.ts`, `trust proxy`) + **resend cooldown** + **metrics logs**.
- [x] `/auth/refresh` rotation + refresh-token revocation on logout; `POST /auth/logout`.
- [x] `GET /me` returns `hasProfile` + `profileComplete` flags (per-role) to drive onboarding routing.

Mobile
- [x] `custom-fetch.ts` base URL + access-token inject + **refresh-on-401** (single-flight) retry (`lib/apiClient.ts`).
- [x] Token storage via `lib/tokenStore.ts` — **expo-secure-store** on native, AsyncStorage fallback on web.
- [x] Wire onboarding: language → role → phone → OTP using `useRequestOtp`/`useVerifyOtp` → `AuthContext.login`.
- [x] Auth guard in `app/index.tsx`: unauthenticated → onboarding; authenticated → route by role.
- [x] Inline errors + spinners + dev OTP autofill + **toast system** (`context/ToastContext.tsx`). Added Urdu + Telugu-first picker.
- [ ] Skeleton loaders — deferred to S3 (no list surface in the auth flow).

Data & DevOps / QA
- [ ] Staging env + automated E2E (OTP happy/expiry/rate-limit) — needs a running Postgres + CI (S0 leftovers).

Data & DevOps / QA
- [ ] Staging env stood up. [ ] E2E: OTP happy path + wrong-code + expiry + rate-limit.

---

## Sprint 2 — Profiles & verification
**Goal:** Workers and contractors build real profiles; KYC states exist (mockable).
**Demo:** Worker sets name/trades/rate/languages/photo + availability; contractor sets company/GST.

Backend
- [x] `PUT /me/worker-profile` — **multi-skill** (`skills[]`, transactional replace, dedupe, one-primary) + **trade validation**.
- [x] `PUT /me/contractor-profile`, `PUT /me/owner-profile` (+ OpenAPI, role-guarded upserts).
- [x] Media: `POST /uploads` signed-URL provider — **Cloudinary signer** (env) + dev stub; `photoUrl`/`licenseUrl` stored on profiles.
- [x] KYC: `POST /me/verification` — **masked Aadhaar** (never raw, DPDP) + e-Shram/BOCW ids, status pending→verified (mock KUA), **audit-logged**.
- [x] `GET /trades` + `GET /localities?city=&isAdda=` (explicit boolean parse) for pickers.

Mobile
- [x] Worker profile edit screen (`app/edit-worker-profile.tsx`) — trades multiselect + primary, wage type, day rate, languages, home locality, Aadhaar; live `useUpsertWorkerProfile`.
- [x] Availability toggle + **location capture** (`expo-location` permission → `useSetAvailability`).
- [x] Contractor profile screen (`app/edit-contractor-profile.tsx`) — name/company/GST/office locality via `useUpsertContractorProfile`.
- [~] Image picker done (`expo-image-picker`, preview); real upload via `/uploads` deferred until Cloudinary env is set (dev stub returns no-storage target).
- [x] Trade & locality pickers from live catalog (`useListTrades`/`useListLocalities`). Trade labels prettified from code (localized `trade.*` keys = follow-up).
- [x] Fixed: role-switch/logout now clears the auth session (`useAuth().logout()`), not just the local role.

QA / Data
- [ ] Seed verified demo accounts. [ ] Tests: profile upsert, skill dedupe, upload signing — need a running Postgres + test harness (S0 leftover).

---

## Sprint 3 — Jobs + nearby matching (THE WEDGE)
**Goal:** Contractor posts a job; workers see "jobs near me"; the labour-adda board is real.
**Demo:** Contractor posts a mason job in Kukatpally; worker 3 km away sees it ranked #1 with distance.

Backend
- [x] `POST /jobs` — start-date (YYYY-MM-DD), duration, and workers-needed (1–500) validation.
- [x] `GET /jobs/nearby` — **ranked** (0.5·distance + 0.3·rating + 0.1·urgency + 0.1·recency) + enriched (trade + contractor + locality).
- [x] `GET /jobs`, `GET /jobs/:id` — enriched via joins (trade code, contractor name/company/rating/verified, locality).
- [x] `GET /workers/nearby` — contractor board: available workers in radius, primary trade, ranked by distance (trade filter supported).
- [x] Save/bookmark: `saved_jobs` table + `POST/DELETE /jobs/:id/save` + `GET /me/saved-jobs` (enriched).

Mobile
- [x] Worker home feed on `useGetNearbyJobs` — **first strangler cut off mock data**; device location (Hyderabad fallback), live trade pills, distance in card, urgency section, **skeletons + empty state**; Apply → `useApplyToJob`, Save → `useSaveJob`.
- [ ] Map view (Leaflet/Mappls) — deferred (needs a native map / react-native-webview dependency).
- [x] Contractor "Post Job" wired to `useCreateJob` (live trades + localities pickers, wage type, urgent flag, lat/lng from area) → live toast.
- [x] Contractor "Workers near me" board (`app/contractor-workers.tsx`, `useGetNearbyWorkers`) + **offline persistence** (React Query → AsyncStorage via `PersistQueryClientProvider`).

QA / Data
- [ ] Seed ~50 demo jobs across Hyderabad addas. [ ] Perf test nearby; PostGIS/GiST if needed. [ ] Tests: bounding-box, ranking, pagination — need a running Postgres.

---

## Sprint 4 — Applications, hiring & notifications
**Goal:** Full apply → shortlist → hire loop with real-time alerts.
**Demo:** Worker applies; contractor accepts; worker gets WhatsApp + push "You're hired".

Backend
- [x] `POST /jobs/:id/apply` (+ duplicate guard) and `POST /applications/:id/withdraw` (worker, ownership-checked).
- [x] `GET /applications` enriched — worker sees a `JobBrief` (trade/contractor/locality), contractor sees a `WorkerBrief` (rating/experience/primary trade) + job title.
- [x] `PATCH /applications/:id/status` → on `accepted`, counts accepted vs `workersNeeded` and **auto-closes** the job (`filled`, inactive).
- [x] **Notifications service** — event handlers persist + dispatch on `ApplicationCreated`/`WorkerHired`; `dispatcher.ts` with Expo-push (env) + console providers (WhatsApp Business API = TODO), registered at boot.
- [x] `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `POST /me/devices` (`device_tokens` table, upsert).

Mobile
- [x] Worker "Applied" tab live (`useListMyApplications`) with status badges + **withdraw**; Saved tab on `useListSavedJobs`.
- [x] Contractor **Applicants** tab (new) — worker cards + **Hire/Reject** via `useUpdateApplicationStatus`, live refetch.
- [x] Notification center wired to real inbox (`useListNotifications` + mark-all-read on open, unread badge). In-app hire confirmation via notification + toast.
- [x] **Call button** (tel:) — worker/contractor phone in the briefs, in Applicants + worker Applications.
- [x] Push **registration** (`expo-notifications` + `expo-device`) — token registered to `/me/devices` on sign-in (`components/PushManager.tsx`, `lib/push.ts`); notification-tap **deep-links** to chat/applications; `app.json` plugin configured. Endpoint e2e-verified. Actual delivery needs a dev build + `eas init` project id (backend Expo dispatch already wired).

QA
- [ ] E2E hire loop across two devices. [ ] Notification delivery test (push + WhatsApp sandbox) — need a running Postgres + devices.

---

## Sprint 5 — Attendance
**Goal:** Contractor/worker mark daily attendance on-site; half-day/OT captured.
**Demo:** Worker checks in within site geofence; contractor sees the day's roster.

Backend
- [x] `POST /attendance/check-in` — **hire-gated** (accepted application) + **geo-fenced** (Haversine vs job coords, `GEOFENCE_METERS`=250) + `check-out`; IST day bucket.
- [x] `PATCH /attendance/:id` — contractor sets full_day/half_day/overtime/absent (own job only).
- [x] `GET /attendance?date=&jobId=` roster (worker brief + times); `GET /me/attendance` history + **earnings summary** (pay factor: full 1× / half 0.5× / OT 1.5× / absent 0).
- [x] Emit `AttendanceMarked` event (feeds S6 payroll).

Mobile
- [x] Worker **Work & Earnings** screen (`app/worker-attendance.tsx`) — check-in/out with `expo-location`, geofence error surfaced from server, earnings summary + history.
- [x] Contractor **Roster** screen (`app/contractor-roster.tsx`) — today's check-ins, mark Full/Half/OT/Absent via `useMarkAttendance`.
- [x] Entry points added to worker & contractor profile menus.

QA / Data
- [x] Geofence edge (inside 0 m → OK, ~8 km → 403) + IST day bucketing + OT-earnings (₹1650 = 1100×1.5) asserted in `drive-flow` e2e. **All pass.**

---

## Sprint 6 — Wallet & UPI payments
**Goal:** Contractors pay workers via UPI; advances (peshgi) and weekly settlement work.
**Demo:** Contractor releases a weekly payout; advance auto-deducted; worker sees credited wallet.

Backend
- [x] **RazorpayX UPI payout** provider scaffold (env-selected) + dev stub; `payment.service.ts`. Webhook `POST /payments/webhook` with HMAC verify (raw-body note for prod).
- [x] `wallet_ledger` postings in **paise**: `advance` (−), `credit` (+earnings), `settlement` (−payout); **balance = SUM(amounts)** (order-independent) — invariant asserted (settles to 0).
- [x] `POST /payouts` — computes unsettled attendance earnings (rate × factor) − outstanding advances → net UPI payout; `GET /me/wallet`, `GET /me/payouts` (dual worker/contractor).
- [x] **Idempotency** — `Idempotency-Key` header + attendance `payoutId` stamping (retry finds nothing to settle); **audit logs** on advance + payout.

Mobile
- [x] Worker **Wallet** screen (`app/worker-wallet.tsx`) — payable balance, payouts, ledger.
- [x] Contractor **Payments** screen (`app/contractor-payments.tsx`) — per-worker **advance (peshgi)** entry + **Settle pay (UPI)** via `useGiveAdvance`/`useCreatePayout`.
- [x] **UPI VPA** capture + validation (worker profile field + `name@bank` regex).

QA / Compliance
- [x] Settlement e2e in `drive-flow`: advance ₹500 → settle (earn ₹1650 − adv ₹500 = **₹1150 paid**) → wallet balance 0 → **idempotent re-settle → 400**. All pass.
- [ ] Sandbox failure/refund paths, reconciliation report, money-path security review — pending live RazorpayX creds.

---

## Sprint 7 — Ratings, reputation & chat
**Goal:** Verified two-way ratings after real jobs; in-app messaging.
**Demo:** After a completed job both parties rate; profile scores update; they chat in-app.

Backend
- [x] `POST /ratings` — **verified** (requires an accepted application on a done job between the two parties); one per direction per job (unique → 409); `GET /users/:id/ratings`, `GET /ratings/pending`.
- [x] **Reputation recompute** → caches `ratingAvg`/`ratingCount` on the rated user's profile.
- [x] Messaging: find-or-create `POST /conversations`, `GET /conversations` (unread + other-brief + last message), `GET`/`POST /conversations/:id/messages`, `POST /conversations/:id/read` (**read receipts**), `GET /realtime/token` (Ably scaffold); `MessageSent` → in-app notification.

Mobile
- [x] **Rate** screen (`app/rate.tsx`, star + review) wired from contractor Applicants and worker Applications (accepted jobs); ratings shown on applicant/roster cards.
- [x] **Chat** — conversations list (`app/messages.tsx`) + thread (`app/chat/[id].tsx`), text messages, **read-on-open**, polling (3–5 s). Image/voice + typing indicators = stretch (deferred).

QA
- [x] Anti-fake asserted in `drive-flow`: rating a stranger → 403, duplicate → 409, reputation cache updates (ratingAvg=4). Chat: find-or-create same id, unread→read, thread ordering, message notification. **All pass.**

---

## Sprint 8 — Owner projects, quotations & AI estimator
**Goal:** Building owners post projects, compare contractor quotes, and get an AI cost/material estimate.
**Demo:** Owner enters 1,200 sqft × 2 floors × standard → BOQ + budget band; receives & compares 2 quotes.

Backend (Node)
- [x] Projects + quotations — `POST /projects`, `GET /me/projects`, `GET /projects/open`, `GET /projects/:id`, `POST /projects/:id/quotations`, `GET /projects/:id/quotations` (owner compare, contractor brief), `PATCH /quotations/:id` (accept → project `in_progress` + auto-reject other bids), `GET /me/quotations`.
- [x] Owner `GET /contractors/search` (city / minRating / verifiedOnly filters).

AI service (Python/FastAPI — new · `ai-service/`)
- [x] Stood up FastAPI service (`/healthz`, `/estimate`, `/recommend/jobs` stub) + Dockerfile + README; HTTP contract wired.
- [x] **Cost/material estimator** (area×floors×finish → cost/sqft, budget band, cement/steel/sand/aggregate/bricks, crew, timeline) seeded with **Hyderabad rates**. Node `/estimate` proxies via `AI_SERVICE_URL`, with an **identical local fallback** (`estimator.ts`) — verified byte-for-byte equal (₹4,560,000 / 960 bags / 190 d) so dev/e2e run without Python.
- [ ] Job/worker recommendation v1 (rules + embeddings) — placeholder endpoint only; deferred.

Mobile
- [x] Owner: **New Project + AI estimator** (`owner-new-project.tsx`), **My Projects** tab + **quotation compare/award** (`owner-project/[id].tsx`). Contractor: **Projects to Quote** (`contractor-projects.tsx`).
- [x] Owner contractor-search screen wired to `/contractors/search` (verified + min-rating filters + name search).

QA
- [x] Estimator sanity + full quotation flow (create → open list → quote → compare → award → in_progress → contractor search) asserted in `drive-flow`. **All pass.**

---

## Sprint 9 — Admin, trust & safety, hardening
**Goal:** Ops can verify users, moderate, and see the business; app is production-hard.
**Demo:** Admin approves a pending KYC; fraud flag raised; dashboards show fill-rate & time-to-hire.

Backend / Admin
- [x] Admin **RBAC** (gated OTP sign-in, allowlist in prod) + **verification queue** (`GET /admin/verifications`, `POST /admin/verifications/:userId` approve/reject → audit + notify).
- [x] **Report/abuse** (`POST /reports`, `GET /admin/reports`), **suspend** (`POST /admin/users/:id/suspend` → audit), **fraud** signal (`GET /admin/fraud/duplicate-devices`).
- [x] **Ops dashboard** (`GET /admin/stats`: users-by-role, jobs/open, applications, hires, **fill-rate**, payouts total, projects, open reports). Manage cities/trades/subscriptions deferred (seeded).
- [x] **Admin Command Center** web SPA (`frontend/admin`, Vite + React) — OTP admin login + 8 sections: **Overview** (KPI tiles, fill-rate ring, role bars, signals), **Verifications** (approve/reject), **Reports** (+suspend), **Fraud** (duplicate devices), **Users** (paginated + role/status/search filters, suspend/reactivate), **Jobs**, **Payments** (payouts + total settled), **Audit log**. Backed by admin list endpoints (`/admin/users|jobs|payouts|audit`, `+/unsuspend`), all e2e-verified. Reuses the shared typed client; typecheck clean.

Cross-cutting hardening
- [x] **Security headers** middleware, RBAC authz verified (non-admin → 403), per-IP/per-phone OTP limits (S1). **Account-status enforcement**: `requireAuth` blocks suspended (403) / deleted (401) tokens.
- [x] **Standard error envelope everywhere** (`{ error, message }`, `requestId` on 500) + edge cases: 404 JSON, malformed-JSON/`413` body-limit, validation errors — all e2e-asserted. Docs: [API.md](API.md). Full fuzzing + dependency audit = ongoing.
- [x] **Readiness** (`GET /readyz` pings DB) + pino request tracing (req id). Sentry/alerting = config (needs DSN).
- [x] **DPDP**: `GET /me/export` (full data bundle) + `DELETE /me` right-to-erasure (soft-delete + **PII scrub** + token/session revoke); onboarding consent line present. Privacy policy = doc task.
- [ ] Load test nearby/feed + Redis caching — deferred to S10 scale-out.

Mobile
- [x] DPDP **Export my data** + **Delete account** in all three profile menus; owner logout now clears the session too.

QA
- [x] Admin/DPDP paths asserted in `drive-flow` (readiness, report→admin, stats, verify, suspend, RBAC 403, export, erasure). Accessibility/offline/regression suite = ongoing.

---

## Sprint 10 — Hyderabad beta launch & scale-out prep
**Goal:** Controlled beta at 3–5 real addas; extract the first service.
**Demo:** Real contractors hiring real workers in Kukatpally/LB Nagar; monitored dashboards.

Launch
- [x] **EAS build profiles** (`eas.json`) + `app.json` launch metadata (id `in.kaamhai.app`, locales te/hi/ur/en, location/photo permissions). Store-listing copy in [LAUNCH.md](LAUNCH.md).
- [x] **Field onboarding kit** documented — adda agent flow (~500 workers/adda), QR posters, demand-seed via CREDAI.
- [x] **Support + ops** — WhatsApp support, FAQ, incident runbook (`/healthz` + `/readyz`), on-call.
- [x] **Analytics funnel** (`lib/analytics.ts`, provider-swappable) wired to `signed_in`/`applied`/`hired`; KPIs (fill-rate, time-to-hire, DAU) defined.

Scale-out prep
- [x] **Extraction seam** — `events.ts` `setExternalPublisher()` (Redis-Streams-ready) + documented plan to extract Notifications/Matching with no domain rewrite (+ PostGIS swap for Matching).
- [x] **CI pipeline** — `.github/workflows/ci.yml`: install → codegen → typecheck → e2e smoke (+ Python import-check).
- [x] Backups / forward-only migration policy / canary documented ([LAUNCH.md](LAUNCH.md)). Actual service split + Redis + load test = execution-time.
- [ ] Post-launch KPI review + Phase-2 grooming (after real users).

---

## Cross-cutting checklists (run every sprint)
Security
- [ ] New endpoints have authz tests. [ ] Secrets rotated/managed. [ ] Audit logs for sensitive ops. [ ] PII minimized/masked.

Quality
- [ ] Coverage ≥ agreed threshold on domain code. [ ] No `any` leaks in new code. [ ] i18n complete (te/hi/ur).

Product/analytics
- [ ] Funnel events instrumented. [ ] Copy reviewed in Telugu/Hindi/Urdu by a native speaker.

## Risk register (top)
| Risk | Impact | Mitigation |
|---|---|---|
| Supply/demand cold-start at addas | High | Field agents seed workers; concentrate on 3–5 addas first |
| Trust between strangers | High | Aadhaar/e-Shram/BOCW badges + verified-only ratings + police-verified flag |
| Low-literacy UX | Med | Voice-first, Telugu/Urdu, big touch targets, icon-led flows |
| Payment disputes / advances | Med | Immutable ledger, attendance-linked payouts, receipts, audit logs |
| Poor on-site connectivity | Med | Offline cache + queued actions |
| DPDP / Aadhaar compliance | High | Authorized KUA only, masked storage, consent + erasure from S9 |
| Premature microservices | Med | Modular monolith until S10; extract one service at a proven seam |
