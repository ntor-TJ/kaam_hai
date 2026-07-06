# Kaam Hai — Architecture, Domain & Delivery Plan

> **Positioning:** *Digitize the Hyderabad labour adda.*
> **Owner:** CTO / BA · **Scope decision:** Node/TS core + Python AI service, **Broad Phase‑1**.
> **Target market (v1):** Greater Hyderabad (GHMC + HMDA).

---

## 0. Strategic reframe (why we are not building 100 features)

The original master prompt (`attached_assets/…MASTER-PROMPT…txt`) is a feature supermarket.
Building all of it upfront is how startups die. We compress the vision into **one wedge that
wins Hyderabad**, then layer the rest.

**The wedge:** In Hyderabad, daily‑wage construction labour is hired at physical
**"labour addas / nakas"** — junctions such as Kukatpally, Miyapur, LB Nagar, Uppal,
Mehdipatnam, Tarnaka — where workers gather at 6–8 AM and contractors haggle in cash.
It is inefficient, trust‑less and unrecorded.

**Kaam Hai's core job‑to‑be‑done:** *A contractor opens the app at 6 AM, sees verified
available masons/helpers within 5 km at transparent fixed day‑rates, taps to hire, the worker
gets a WhatsApp/call, and attendance + UPI payment are tracked.*

Everything else (owner quotations, project management, AI cost estimator) is **expansion**.
This drives every technical decision: **geo‑matching + trust + attendance/payment** are core.

---

## 1. Civil domain model (the part generic engineers get wrong)

### Skill taxonomy with local names (seed data)
Hyderabad wage bands (2024–25 market reality, ₹/day):

| Trade (English) | Local (Hindi/Telugu/Urdu) | Skill | ₹/day |
|---|---|---|---|
| Mason | Raj Mistri / Tapi mestri | Skilled | 900–1,300 |
| Helper / Unskilled | Beldar / Coolie / Mazdoor | Unskilled | 600–750 |
| Bar bender / Steel fixer | Sariya | Skilled | 900–1,200 |
| Shuttering / Centering | Centering mestri | Skilled | 850–1,100 |
| Plasterer / POP | Plaster / POP mistri | Skilled | 900–1,200 |
| Tile / Marble | Tile mestri | Skilled | 1,000–1,500 |
| Painter | Painter | Skilled | 800–1,100 |
| Electrician | Current mestri | Skilled | 700–1,200 |
| Plumber | Plumber | Skilled | 800–1,200 |
| Waterproofing / Welder / Carpenter / Machine operator / Supervisor / Foreman | — | mixed | 700–1,600 |

### Domain primitives the schema models natively
- **Wage types:** `daily` / `monthly` / `piece` (₹/sqft plastering, ₹/brass masonry, ₹/running‑ft).
  A lot of finishing work is piece‑rate, not daily.
- **Crew / Gang hiring:** contractors hire *gangs* (1 mason + N helpers) via a *mukadam*
  (labour supervisor). We model a **Gang** entity, not just Worker.
- **Project phases** (for estimator): excavation → foundation → plinth → RCC/superstructure →
  brickwork → plastering → flooring → finishing.
- **Units:** sqft, brass (100 cft), cft, cement bags, steel kg, running‑ft.
- **Attendance reality:** half‑day, overtime (OT), **advance (*peshgi*) deductions**, weekly
  settlement. Generic wallet code ignores advances — we don't.

### Compliance to bake in (Telangana)
- **BOCW Welfare Board** (Telangana B&OCW) + **e‑Shram** linkage → trust badge *and* a real
  worker benefit (insurance/pension). Differentiator.
- **Aadhaar eKYC** via authorized KUA / DigiLocker; store **masked + verification token only**
  (DPDP Act 2023 — never raw Aadhaar).
- **RERA Telangana (TG‑RERA)** project ID for owner/contractor project legitimacy (Phase 2).
- **DPDP Act 2023:** consent, data minimization, right to erasure from day one.

---

## 2. Target architecture — layered now, microservices at the seams

**Decision: start as a Modular Monolith with strict layering and hard module boundaries,**
deployed as one service, carved into microservices at proven seams later. A 20‑service mesh
with a tiny team is negligent. The pnpm‑workspace scaffold is already ideal for this.

### 2a. Layered architecture (inside every module)
```
Presentation    Express routers, OpenAPI DTOs, Zod validation   (thin)
Application     use-cases / services, transactions
Domain          entities, rules, wage/geo logic                 (pure, no framework/DB)
Infrastructure  Drizzle repos, Redis, S3, SMS adapters          (behind interfaces)
```
CI enforces: Domain imports nothing outward; Presentation never touches the DB directly.
This is what makes later extraction cheap.

### 2b. Bounded contexts (future services)
Each is a module now (`backend/api-server/src/modules/<name>`), a service later.

| Context | Owns | Extract when |
|---|---|---|
| Identity & Auth | phone OTP, JWT/refresh, roles, sessions | early (security isolation) |
| Profile & Verification | profiles, Aadhaar/e‑Shram/BOCW KYC, docs | — |
| Marketplace (Jobs) | job posts, gang requirements, lifecycle | — |
| Matching & Geo‑Search | nearby, ranking, availability | **first to extract** (scale) |
| Applications & Hiring | apply/accept/reject, offers | — |
| Attendance | check‑in/out, half‑day/OT, geo‑fenced | — |
| Payments & Wallet | UPI payouts, advances, settlements, ledger | early (audit isolation) |
| Reputation | weighted, verified‑only ratings | — |
| Messaging | real‑time chat, voice notes | extract (stateful/WS) |
| Notifications | FCM push, WhatsApp, SMS fan‑out | extract (async worker) |
| AI Services | recommendations, cost/salary estimator, smart search | **Python service, day 1** |
| Admin & Trust/Safety | verification queue, fraud, moderation, CMS | — |
| Media | image/doc upload, transcode | — |

**Communication:** synchronous via OpenAPI‑generated typed clients now; **asynchronous** via an
in‑process event bus (`WorkerHired`, `AttendanceMarked`, `PaymentReleased`) that becomes Redis
Streams → later NATS/Kafka on extraction — **with no domain code change**.

### 2c. Stack (overrides the master prompt's FastAPI‑everywhere)
Stay on **Node/TypeScript** for transactional services — the repo already gives end‑to‑end type
safety (OpenAPI → Orval → the same React Query hooks + Zod types the mobile app consumes).
**AI Services stay Python/FastAPI** as a separate service from day one.

- **API:** Express 5 + TS, Drizzle ORM (`database/db`)
- **DB:** PostgreSQL (+ **PostGIS** as a Phase‑2 geo optimization; MVP uses lat/lng + Haversine)
- **Cache/queue:** Redis + BullMQ
- **Media:** Cloudinary / S3‑compatible
- **Realtime chat:** managed (Ably/Pusher) to start
- **OTP SMS:** **MSG91 / Gupshup** (India‑native, DLT‑compliant) — not Twilio
- **Notifications:** **WhatsApp Business API** (primary) + FCM push fallback
- **Maps:** **Mappls (MapmyIndia)** or Google; Leaflet render
- **Payments:** **RazorpayX / Route** (UPI payouts, marketplace split)
- **Auth:** JWT access + rotating refresh, phone‑OTP primary
- **Deploy:** Docker; single service now, split later

---

## 3. The three workstreams

### A — DB schema + API contract *(foundation, first)*
Per‑table Drizzle files under `database/db/src/schema/` (one model per file). The **OpenAPI spec is
the source of truth** — codegen flows to mobile + Zod validators. Non‑negotiables: FKs
everywhere, geo indexes, feed composite indexes, soft‑delete + `audit_logs`, no raw Aadhaar.

### B — Backend modules *(dependency order)*
1. **Auth** (OTP + JWT + role guard + rate‑limit) — everything blocks on this.
2. **Profile & Verification** (onboarding, media, KYC state machine).
3. **Marketplace + Matching** (`GET /jobs/nearby`, ranked by distance × rating × availability × wage‑fit). *The fund‑raising demo.*
4. **Applications & Hiring** (emits `WorkerHired`).
5. **Attendance** (geo‑fenced check‑in, half/OT).
6. **Payments & Wallet** (Razorpay payouts, advances, weekly settlement, ledger).
7. **Reputation, Messaging, Notifications, Admin, Owner Quotations.**

### C — Connect mobile to live API *(strangler pattern)*
`api/api-client-react` already generates hooks from the spec. Point `custom-fetch.ts` at the API
+ inject JWT (refresh on 401), then replace `mockData.ts` screen‑by‑screen behind the generated
hooks. Keep mocks as MSW fixtures. Add optimistic updates, skeletons, **offline cache** (React
Query persist — sites have poor signal), and **Telugu + Urdu** i18n.

---

## 4. Improvise to the next level (differentiators)
- **Labour‑adda live map** — "available now within 5 km" board. The digital naka. *This is the product.*
- **Gang/Mukadam hiring** — hire a crew in one tap; mukadam manages attendance + payout split.
- **Advance (peshgi) + weekly UPI settlement** with auto‑deduction — matches real cash flow.
- **Trust stack** — Aadhaar + e‑Shram + BOCW + police‑verification badge + weighted verified‑only ratings.
- **Voice‑first, Telugu/Hindi/Urdu** — many workers are low‑literacy; voice search & voice job posting (Bhashini/ASR).
- **WhatsApp as the notification rail** — far better open rates than push.
- **AI cost/material estimator** (Python) — area + floors + finish → BOQ, cement bags, steel kg, crew, timeline, budget band (Hyderabad rates).
- **Offline‑first mobile** + **monsoon‑aware scheduling** (RCC pours stop in rain).

---

## 5. Hyderabad localization
- **Language priority: Telugu → Hindi/Deccani‑Urdu → English.** Add **`ur`**; deprioritize ml/mr for v1.
- **Seed `localities`** with GHMC wards + real addas: Kukatpally, Miyapur, Madhapur, Gachibowli,
  LB Nagar, Uppal, Dilsukhnagar, Mehdipatnam, Kompally, Shamshabad, Tarnaka, ECIL, Attapur,
  Financial District.
- **Geo‑fence launch to GHMC + HMDA.** One‑city depth beats ten‑city breadth.
- **GTM:** field agents onboard 500 workers/naka; contractor side via CREDAI Hyderabad / Telangana Builders Federation.

---

## 6. Phased roadmap

| Phase | Weeks | Scope | Exit criteria |
|---|---|---|---|
| **0 Foundations** | 1–2 | Schema, Phase‑1 OpenAPI, Auth, CI (lint/typecheck/layer‑boundary/migrations), infra (PG, Redis, MSG91 sandbox) | OTP login end‑to‑end |
| **1 The Wedge (MVP)** | 3–8 | Profiles+KYC(mock), Jobs, nearby‑matching, Apply/Hire, mobile wired (worker+contractor), Telugu/Urdu | Contractor hires a nearby worker, Hyderabad data |
| **2 Trust & Money** | 9–14 | Attendance, Wallet+advances+Razorpay UPI, verified ratings, WhatsApp, real Aadhaar/e‑Shram | Full hire → attendance → paid cycle |
| **3 Owner & AI** | 15–22 | Owner quotations/compare, AI estimator+recs (Python), admin/trust dashboard, chat | Owner posts project → quotes; estimator live |
| **4 Scale‑out** | ongoing | Extract Matching, Payments, Notifications, Messaging behind event bus; observability, load‑test | Services split, no domain rewrite |

---

## 7. Non‑functionals
- **Security:** JWT rotation, per‑phone OTP rate‑limit + lockout, RBAC middleware, Zod on every
  input, secrets in vault, encrypted PII at rest, full `audit_logs`. Keep `.npmrc`
  `minimumReleaseAge` supply‑chain guard.
- **Compliance:** DPDP consent & erasure; Aadhaar via authorized KUA only, masked storage.
- **Observability:** structured logs (pino), request tracing, health/readiness, Sentry, business
  dashboards (fill‑rate, time‑to‑hire).
- **Testing:** unit (domain), integration (MSW + testcontainers PG), OpenAPI contract tests,
  E2E on the hire flow.
- **Cost:** managed PG/Redis/Ably keep ops near‑zero for MVP; single service until traffic warrants split.

---

## 8. Build status (this repo)
Phase‑0 scaffolding implemented in code:
- `database/db/src/schema/*` — broad Phase‑1 Drizzle schema (users, OTP, trades, localities, worker/contractor/owner profiles, gangs, jobs, applications, attendance, wallet, payouts, ratings, owner projects & quotations, notifications, messaging, audit logs).
- `api/api-spec/openapi.yaml` — auth, profile/me, jobs (incl. `GET /jobs/nearby`), applications.
- `backend/api-server/src/modules/*` — Auth/OTP + JWT, auth middleware, jobs & profile routes.

### Commands to run in the Replit/CI environment
```bash
pnpm install                                   # installs workspace deps
pnpm --filter @workspace/api-spec run codegen  # regenerate hooks + Zod from openapi.yaml
pnpm --filter @workspace/db run push           # push schema (needs DATABASE_URL)
pnpm run typecheck                             # full typecheck
pnpm --filter @workspace/api-server run dev     # run API (needs PORT, DATABASE_URL, JWT_SECRET)
```
Required env: `DATABASE_URL`, `PORT`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, (later) `MSG91_*`.
