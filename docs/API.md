# Kaam Hai — API Reference

Base path: **`/api`** · Contract source of truth: [`api/api-spec/openapi.yaml`](../api/api-spec/openapi.yaml)
(→ generates the typed React-Query hooks in `api/api-client-react` and the Zod
validators in `api/api-zod`). 74 endpoints across 14 domains.

## Authentication
Phone-OTP → JWT. `Authorization: Bearer <accessToken>` on protected routes.
1. `POST /auth/otp/request` `{ phone, role }` → sends an OTP (dev returns `devCode`).
2. `POST /auth/otp/verify` `{ phone, role, code }` → `{ tokens: { accessToken, refreshToken }, user, isNewUser }`.
3. `POST /auth/refresh` `{ refreshToken }` → new rotated token pair.
4. `POST /auth/logout` `{ refreshToken }` → revokes it.

- **Access token**: short-lived (15 min default). **Refresh token**: rotating, revocable, 30 days.
- `requireAuth` also blocks accounts that are **suspended** (→ 403) or **deleted** (→ 401) even if the JWT is still valid.
- **Roles**: `worker`, `contractor`, `owner`, `admin`. Admin sign-in is gated to `ADMIN_PHONES` in production.

## Error envelope
Every error returns the same JSON shape:
```json
{ "error": "<machine_code>", "message": "<human readable>" }
```
`500` responses also include a `requestId` for support/trace correlation.

### Status codes
| Code | Meaning |
|---|---|
| 200 / 201 / 204 | success / created / no content |
| 400 | validation, malformed JSON, or a domain rule (`error` says which) |
| 401 | missing/invalid/expired token, or erased account |
| 403 | wrong role (RBAC), not your resource, or suspended account |
| 404 | route or resource not found |
| 409 | conflict (duplicate) |
| 413 | body larger than 1 MB |
| 429 | rate-limited (OTP) |
| 503 | `/readyz` when the DB is unreachable |

### Error codes (`error` field)
| Code | When |
|---|---|
| `validation_error` | Zod input validation failed (`message` names the field) |
| `malformed_json` / `payload_too_large` | bad or oversized request body |
| `unauthorized` / `forbidden` / `not_found` | auth / RBAC / missing resource |
| `rate_limited` | OTP per-IP or per-phone limit / resend cooldown |
| `otp_expired` / `otp_invalid` | OTP verify failures |
| `already_applied` / `already_rated` | duplicate application / rating (409) |
| `job_closed` | applying to a non-open job |
| `no_profile` | KYC before a worker profile exists |
| `invalid_trade` | a skill references an unknown trade |
| `nothing_to_settle` / `advances_exceed_earnings` | payout with no unpaid earnings / advances too high |
| `empty_message` | chat message with no text or media |
| `bad_signature` | payment webhook signature mismatch |
| `internal_error` | unhandled server error (includes `requestId`) |

## Endpoints by domain

### Health
- `GET  /healthz` — liveness
- `GET  /readyz` — readiness (pings the database; 503 if down)

### Auth
- `POST /auth/otp/request` · `POST /auth/otp/verify` · `POST /auth/refresh` · `POST /auth/logout`

### Profile
- `GET  /me` — current user + `hasProfile`/`profileComplete` flags
- `PUT  /me/worker-profile` — name, skills[] (trade-validated), wage, rate, languages, locality, UPI
- `PUT  /me/contractor-profile` · `PUT /me/owner-profile`
- `PUT  /me/availability` — worker availability + last location
- `POST /me/verification` — Aadhaar (masked)/e-Shram/BOCW KYC
- `POST /uploads` — signed upload target (Cloudinary in prod)

### Catalog
- `GET  /trades` · `GET /localities?city=&isAdda=`

### Jobs & matching
- `GET  /jobs?tradeId=&page=&pageSize=` · `POST /jobs` (contractor) · `GET /jobs/{id}`
- `GET  /jobs/nearby?lat=&lng=&radiusKm=&tradeId=` — ranked (distance × rating × urgency × recency)
- `GET  /workers/nearby` — contractor board of available workers
- `POST /jobs/{id}/save` · `DELETE /jobs/{id}/save` · `GET /me/saved-jobs`

### Applications & hiring
- `POST /jobs/{id}/apply` (worker) · `POST /applications/{id}/withdraw` (worker)
- `GET  /applications` — enriched (worker→job brief, contractor→worker brief; includes phone)
- `PATCH /applications/{id}/status` (contractor) — accept/reject; auto-fills the job

### Attendance & earnings
- `POST /attendance/check-in` (hire-gated + geo-fenced) · `POST /attendance/check-out`
- `PATCH /attendance/{id}` (contractor: full/half/OT/absent)
- `GET  /attendance?date=&jobId=` (roster) · `GET /me/attendance` (history + earnings)

### Payments (wallet & UPI)
- `POST /workers/{workerId}/advance` — record peshgi
- `POST /payouts` — settle earnings − advances via UPI (send `Idempotency-Key`)
- `GET  /me/wallet` · `GET /me/payouts` · `POST /payments/webhook`

### Ratings & reputation
- `POST /ratings` (verified) · `GET /ratings/pending` · `GET /users/{userId}/ratings`

### Messaging
- `POST /conversations` (find-or-create) · `GET /conversations`
- `GET  /conversations/{id}/messages` · `POST /conversations/{id}/messages`
- `POST /conversations/{id}/read` · `GET /realtime/token`

### Notifications
- `GET  /notifications` · `POST /notifications/{id}/read` · `POST /notifications/read-all`
- `POST /me/devices` — register a push token

### Owner projects, quotations & AI
- `POST /estimate` — AI cost/material estimate (proxies the Python service)
- `POST /projects` · `GET /me/projects` · `GET /projects/open` · `GET /projects/{id}`
- `POST /projects/{id}/quotations` · `GET /projects/{id}/quotations` · `GET /me/quotations`
- `PATCH /quotations/{id}` (accept/reject) · `GET /contractors/search`

### Account (DPDP)
- `POST /reports` — abuse report · `GET /me/export` — data export · `DELETE /me` — erasure

### Admin (role=admin)
- `GET  /admin/stats` — ops dashboard
- `GET  /admin/verifications` · `POST /admin/verifications/{userId}`
- `GET  /admin/reports` · `POST /admin/users/{id}/suspend` · `POST /admin/users/{id}/unsuspend`
- `GET  /admin/users?role=&status=&q=&page=&pageSize=` · `GET /admin/jobs` · `GET /admin/payouts` · `GET /admin/audit`
- `GET  /admin/fraud/duplicate-devices`

## Domain events (in-process bus → notifications)
`ApplicationCreated`, `WorkerHired`, `AttendanceMarked`, `MessageSent`. Handlers persist an in-app
notification and fan out to push (Expo)/WhatsApp. Extractable to a service via
`setExternalPublisher()` (Redis Streams) with no call-site change.
