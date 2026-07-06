/**
 * End-to-end smoke test of S1–S4 against an embedded PGlite Postgres.
 * Run: DB_DRIVER=pglite NODE_ENV=development tsx scripts/src/drive-flow.ts
 *
 * Boots the real Express app in-process, migrates + seeds, then drives the full
 * wedge loop over HTTP: sign in → profile → post job → nearby → apply → hire →
 * notify. Prints a ✓/✗ per assertion and exits non-zero on any failure.
 */
import path from "node:path";
import type { AddressInfo } from "node:net";

import { applyMigrations, db, seedReferenceData } from "@workspace/db";

import app from "../../backend/api-server/src/app";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (cond: unknown, label: string) => {
  console.log(`  ${cond ? "✓" : "✗"} ${label}`);
  if (!cond) failures++;
};

type Json = Record<string, unknown> | unknown[] | null;
let base = "";

async function api(
  method: string,
  pathname: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: any }> {
  const res = await fetch(base + pathname, {
    method,
    headers: {
      "content-type": "application/json",
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  const text = await res.text();
  let body: Json = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text as unknown as Json;
  }
  return { status: res.status, body };
}

async function signIn(phone: string, role: string): Promise<{ token: string; userId: string }> {
  const req = await api("POST", "/api/auth/otp/request", { body: { phone, role } });
  const code = req.body?.devCode as string;
  const vr = await api("POST", "/api/auth/otp/verify", { body: { phone, role, code } });
  return { token: vr.body.tokens.accessToken, userId: vr.body.user.id };
}

async function main() {
  console.log("→ Migrating embedded PGlite database…");
  await applyMigrations(path.resolve("database/db/drizzle"));
  await seedReferenceData(db);
  console.log("→ Seeded trades + Hyderabad localities");

  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  console.log(`→ API listening on ${base}\n`);

  // --- Health ---
  console.log("Health");
  const health = await api("GET", "/api/healthz");
  check(health.status === 200 && health.body?.status === "ok", "GET /healthz → ok");

  console.log("\nEdge cases · error envelope");
  const nf = await api("GET", "/api/does-not-exist");
  check(nf.status === 404 && nf.body?.error === "not_found", "unknown route → 404 JSON envelope");
  const unauth = await api("GET", "/api/me");
  check(unauth.status === 401 && unauth.body?.error === "unauthorized", "missing token → 401 unauthorized");
  const badJson = await fetch(`${base}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{not valid json",
  });
  check(badJson.status === 400, "malformed JSON body → 400");
  const badInput = await api("POST", "/api/auth/otp/request", { body: { phone: "12", role: "worker" } });
  check(badInput.status === 400 && badInput.body?.error === "validation_error", "invalid input → 400 validation_error");

  // --- S1: Worker signs in via OTP ---
  console.log("\nS1 · Auth (worker)");
  const worker = await signIn("+919000000001", "worker");
  check(!!worker.token, "worker OTP request→verify returns a JWT");

  // --- Catalog ---
  const trades = (await api("GET", "/api/trades")).body as any[];
  const mason = trades.find((t) => t.code === "mason");
  const localities = (await api("GET", "/api/localities?city=Hyderabad")).body as any[];
  const kukatpally = localities.find((l) => l.name === "Kukatpally");
  check(!!mason && !!kukatpally, `catalog seeded (${trades.length} trades, ${localities.length} localities)`);

  // --- S2: Worker profile + availability + KYC ---
  console.log("\nS2 · Worker profile & verification");
  const prof = await api("PUT", "/api/me/worker-profile", {
    token: worker.token,
    body: {
      name: "Raju Kumar",
      experienceYears: 8,
      languages: ["te", "hi"],
      defaultWageType: "daily",
      expectedDayRate: 1000,
      upiVpa: "raju@okhdfcbank",
      skills: [{ tradeId: mason.id, isPrimary: true, wageType: "daily", rate: 1000 }],
    },
  });
  check(prof.status === 200 && prof.body.name === "Raju Kumar", "PUT /me/worker-profile (multi-skill)");

  const avail = await api("PUT", "/api/me/availability", {
    token: worker.token,
    body: { isAvailable: true, lat: kukatpally.lat, lng: kukatpally.lng },
  });
  check(avail.status === 204, "PUT /me/availability (location captured)");

  const kyc = await api("POST", "/api/me/verification", {
    token: worker.token,
    body: { aadhaarNumber: "123412341234", eshramId: "ESH-999" },
  });
  check(kyc.status === 200 && kyc.body.aadhaarStatus === "verified" && kyc.body.aadhaarMasked === "XXXX-XXXX-1234",
    "POST /me/verification → masked + verified");

  const me = await api("GET", "/api/me", { token: worker.token });
  check(me.body.hasProfile === true && me.body.profileComplete === true, "GET /me → profileComplete");

  // --- Contractor signs in + profile ---
  console.log("\nS1/S2 · Contractor");
  const contractor = await signIn("+919000000002", "contractor");
  check(!!contractor.token, "contractor OTP sign-in");
  const cprof = await api("PUT", "/api/me/contractor-profile", {
    token: contractor.token,
    body: { name: "Anil", company: "Sri Constructions", gstNumber: "36ABCDE1234F1Z5" },
  });
  check(cprof.status === 200, "PUT /me/contractor-profile");

  // --- S3: Contractor posts a job; worker sees it ranked nearby ---
  console.log("\nS3 · Post job & ranked nearby matching");
  const created = await api("POST", "/api/jobs", {
    token: contractor.token,
    body: {
      tradeId: mason.id,
      title: "Mason needed — Kukatpally site",
      wageType: "daily",
      rate: 1100,
      workersNeeded: 1,
      localityId: kukatpally.id,
      lat: kukatpally.lat,
      lng: kukatpally.lng,
      urgency: "urgent",
      durationDays: 30,
    },
  });
  check(created.status === 201 && !!created.body.id, "POST /jobs (contractor)");
  const jobId = created.body.id as string;

  const nearby = (await api("GET",
    `/api/jobs/nearby?lat=${kukatpally.lat}&lng=${kukatpally.lng}&radiusKm=10`)).body as any[];
  const found = nearby.find((j) => j.id === jobId);
  check(!!found, `GET /jobs/nearby returns the job (${nearby.length} nearby)`);
  check(found && found.distanceKm < 0.5 && typeof found.rankScore === "number", `enriched + ranked (dist=${found?.distanceKm}km, score=${found?.rankScore})`);
  check(found && found.tradeCode === "mason" && found.contractorName === "Anil" && found.contractorVerified === false,
    `enriched: trade=${found?.tradeCode}, contractor=${found?.contractorName}`);

  // --- S4: Apply → hire → notify ---
  console.log("\nS4 · Apply, hire & notify");
  const applied = await api("POST", `/api/jobs/${jobId}/apply`, { token: worker.token, body: {} });
  check(applied.status === 201 && applied.body.status === "applied", "worker POST /jobs/:id/apply");
  const appId = applied.body.id as string;

  const dupe = await api("POST", `/api/jobs/${jobId}/apply`, { token: worker.token, body: {} });
  check(dupe.status === 409, "duplicate apply → 409");

  await sleep(300); // let the ApplicationCreated handler persist the notification

  const cApps = (await api("GET", "/api/applications", { token: contractor.token })).body as any[];
  const cApp = cApps.find((a) => a.id === appId);
  check(!!cApp && cApp.worker?.name === "Raju Kumar" && cApp.job?.title?.includes("Mason"),
    "contractor GET /applications → enriched with worker + job");
  check(cApp?.worker?.phone === "+919000000001", "applicant brief includes worker phone (call)");
  const wApps = (await api("GET", "/api/applications", { token: worker.token })).body as any[];
  check(wApps[0]?.job?.contractorPhone === "+919000000002", "worker sees contractor phone (call)");

  const accept = await api("PATCH", `/api/applications/${appId}/status`, {
    token: contractor.token,
    body: { status: "accepted" },
  });
  check(accept.status === 200 && accept.body.status === "accepted", "contractor accepts (hire)");

  await sleep(300); // let WorkerHired handler + auto-close run

  const job = await api("GET", `/api/jobs/${jobId}`);
  check(job.body.status === "filled", "job auto-closed to 'filled' when workersNeeded met");

  const wNotifs = (await api("GET", "/api/notifications", { token: worker.token })).body as any[];
  check(wNotifs.some((n) => n.type === "hire_confirmation"), "worker inbox has hire_confirmation");
  const cNotifs = (await api("GET", "/api/notifications", { token: contractor.token })).body as any[];
  check(cNotifs.some((n) => n.type === "application_update"), "contractor inbox has application_update");

  const dev = await api("POST", "/api/me/devices", {
    token: worker.token,
    body: { token: "ExponentPushToken[test-device-1]", platform: "expo" },
  });
  check(dev.status === 204, "worker registers a push device token (for push)");

  // --- S5: Attendance & earnings ---
  console.log("\nS5 · Attendance & earnings");
  const far = await api("POST", "/api/attendance/check-in", {
    token: worker.token,
    body: { jobId, lat: 17.4156, lng: 78.3419 }, // Financial District, ~8 km away
  });
  check(far.status === 403, "check-in outside geofence → 403");

  const checkIn = await api("POST", "/api/attendance/check-in", {
    token: worker.token,
    body: { jobId, lat: kukatpally.lat, lng: kukatpally.lng },
  });
  check(checkIn.status === 200 && checkIn.body.status === "full_day" && !!checkIn.body.checkInAt,
    "worker check-in at site → full_day");

  const roster = (await api("GET", "/api/attendance", { token: contractor.token })).body as any[];
  const entry = roster.find((r) => r.jobId === jobId && r.worker?.userId === worker.userId);
  check(!!entry && entry.worker.name === "Raju Kumar", `contractor roster shows worker (${roster.length} today)`);

  const mark = await api("PATCH", `/api/attendance/${entry?.id}`, {
    token: contractor.token,
    body: { status: "overtime" },
  });
  check(mark.status === 200 && mark.body.status === "overtime", "contractor marks overtime");

  const checkOut = await api("POST", "/api/attendance/check-out", { token: worker.token, body: { jobId } });
  check(checkOut.status === 200 && !!checkOut.body.checkOutAt, "worker check-out");

  const myAtt = (await api("GET", "/api/me/attendance", { token: worker.token })).body as any;
  check(myAtt.summary.daysWorked >= 1 && myAtt.summary.totalEarned === 1650,
    `earnings: ${myAtt.summary?.daysWorked} day(s), ₹${myAtt.summary?.totalEarned} (OT ×1.5 of ₹1100)`);

  // --- S6: Wallet & UPI payments ---
  console.log("\nS6 · Wallet & UPI payments");
  const adv = await api("POST", `/api/workers/${worker.userId}/advance`, {
    token: contractor.token,
    body: { amountPaise: 50000, note: "Fuel advance" },
  });
  check(adv.status === 200 && adv.body.entryType === "advance" && adv.body.balanceAfterPaise === -50000,
    "contractor gives ₹500 advance → ledger −50000");

  // earnings 165000 (OT 1.5×₹1100) − advance 50000 = net 115000
  const payout = await api("POST", "/api/payouts", { token: contractor.token, body: { workerId: worker.userId } });
  check(payout.status === 200 && payout.body.amountPaise === 115000 && payout.body.status === "paid",
    `settlement: net ₹1150 paid (earn=${payout.body.earningsPaise}, adv=${payout.body.advancePaise})`);

  const wallet = (await api("GET", "/api/me/wallet", { token: worker.token })).body as any;
  check(wallet.balancePaise === 0 && wallet.entries.length === 3,
    `wallet balance settles to 0 (${wallet.entries?.length} ledger entries: advance+credit+settlement)`);

  const wpays = (await api("GET", "/api/me/payouts", { token: worker.token })).body as any[];
  check(wpays.length === 1 && wpays[0].amountPaise === 115000, "worker sees the payout");

  const resettle = await api("POST", "/api/payouts", { token: contractor.token, body: { workerId: worker.userId } });
  check(resettle.status === 400, "re-settle → 400 (attendance stamped, idempotent)");

  // --- S7: Ratings & chat ---
  console.log("\nS7 · Ratings & reputation");
  const pendingBefore = (await api("GET", "/api/ratings/pending", { token: worker.token })).body as any[];
  check(pendingBefore.some((p) => p.counterpartyId === contractor.userId), "worker has a pending rating for the contractor");

  const fake = await api("POST", "/api/ratings", {
    token: worker.token,
    body: { toUserId: "00000000-0000-0000-0000-000000000000", jobId, score: 5 },
  });
  check(fake.status === 403, "rating a stranger (no relationship) → 403");

  const rate1 = await api("POST", "/api/ratings", {
    token: worker.token,
    body: { toUserId: contractor.userId, jobId, score: 5, review: "Paid on time, good site" },
  });
  check(rate1.status === 200 && rate1.body.score === 5, "worker rates contractor 5★");

  const dupRate = await api("POST", "/api/ratings", {
    token: worker.token,
    body: { toUserId: contractor.userId, jobId, score: 3 },
  });
  check(dupRate.status === 409, "duplicate rating → 409");

  const rate2 = await api("POST", "/api/ratings", {
    token: contractor.token,
    body: { toUserId: worker.userId, jobId, score: 4, review: "Hard worker" },
  });
  check(rate2.status === 200, "contractor rates worker 4★");

  const workerReviews = (await api("GET", `/api/users/${worker.userId}/ratings`)).body as any[];
  check(workerReviews.length === 1 && workerReviews[0].score === 4 && workerReviews[0].fromName === "Anil",
    "worker's reviews list shows the 4★ from Anil");

  const appsAfter = (await api("GET", "/api/applications", { token: contractor.token })).body as any[];
  check(appsAfter[0]?.worker?.ratingAvg === 4, "reputation cache updated on worker profile (ratingAvg=4)");

  console.log("\nS7 · Chat");
  const conv = await api("POST", "/api/conversations", { token: contractor.token, body: { otherUserId: worker.userId, jobId } });
  check(conv.status === 200 && !!conv.body.id, "contractor opens a conversation");
  const convId = conv.body.id as string;
  const conv2 = await api("POST", "/api/conversations", { token: worker.token, body: { otherUserId: contractor.userId } });
  check(conv2.body.id === convId, "worker opening the same pair → same conversation (find-or-create)");

  const sent = await api("POST", `/api/conversations/${convId}/messages`, { token: contractor.token, body: { body: "Reach the site by 8 AM" } });
  check(sent.status === 200 && sent.body.body === "Reach the site by 8 AM", "contractor sends a message");

  const wConvs = (await api("GET", "/api/conversations", { token: worker.token })).body as any[];
  check(wConvs.length === 1 && wConvs[0].unread === 1 && wConvs[0].otherUser?.name === "Anil",
    "worker's conversation list shows 1 unread from Anil");

  await api("POST", `/api/conversations/${convId}/read`, { token: worker.token });
  const wConvs2 = (await api("GET", "/api/conversations", { token: worker.token })).body as any[];
  check(wConvs2[0]?.unread === 0, "after read → unread 0");

  const msgs = (await api("GET", `/api/conversations/${convId}/messages`, { token: worker.token })).body as any[];
  check(msgs.length === 1 && msgs[0].body === "Reach the site by 8 AM", "worker fetches the thread");

  await sleep(300); // let MessageSent → notification persist
  const wNotifs2 = (await api("GET", "/api/notifications", { token: worker.token })).body as any[];
  check(wNotifs2.some((n) => n.type === "message"), "worker inbox has a 'message' notification");

  // --- S8: Owner projects, quotations & AI estimator ---
  console.log("\nS8 · Owner projects, quotations & estimator");
  const owner = await signIn("+919000000003", "owner");
  check(!!owner.token, "owner OTP sign-in");
  await api("PUT", "/api/me/owner-profile", { token: owner.token, body: { name: "Meena", localityId: kukatpally.id } });

  const est = (await api("POST", "/api/estimate", {
    token: owner.token,
    body: { builtUpAreaSqft: 1200, floors: 2, finishGrade: "standard" },
  })).body as any;
  check(
    est.totalAreaSqft === 2400 && est.costPerSqft === 1900 && est.estimatedCost === 2400 * 1900 && est.materials.cementBags === 960,
    `estimate: ₹${est.estimatedCost?.toLocaleString?.("en-IN")} for ${est.totalAreaSqft} sqft, ${est.materials?.cementBags} cement bags, ~${est.timelineDays}d`,
  );

  const proj = await api("POST", "/api/projects", {
    token: owner.token,
    body: { title: "G+1 house at Kukatpally", localityId: kukatpally.id, builtUpAreaSqft: 1200, floors: 2, finishGrade: "standard" },
  });
  check(proj.status === 201 && !!proj.body.id, "owner creates a project");
  const projectId = proj.body.id as string;

  const openProjects = (await api("GET", "/api/projects/open", { token: contractor.token })).body as any[];
  check(openProjects.some((p) => p.id === projectId && p.ownerName === "Meena"),
    `contractor sees ${openProjects.length} open project(s)`);

  const quote = await api("POST", `/api/projects/${projectId}/quotations`, {
    token: contractor.token,
    body: { amountPaise: 450000000, timelineDays: 120, notes: "Turnkey incl. materials" },
  });
  check(quote.status === 201 && quote.body.status === "submitted", "contractor submits a quotation");
  const quoteId = quote.body.id as string;

  const quotes = (await api("GET", `/api/projects/${projectId}/quotations`, { token: owner.token })).body as any[];
  check(quotes.length === 1 && quotes[0].contractorName === "Anil" && quotes[0].amountPaise === 450000000,
    "owner compares quotations (with contractor brief)");

  const acceptQuote = await api("PATCH", `/api/quotations/${quoteId}`, { token: owner.token, body: { status: "accepted" } });
  check(acceptQuote.status === 200 && acceptQuote.body.status === "accepted", "owner accepts the quotation");
  const projAfter = (await api("GET", `/api/projects/${projectId}`, { token: owner.token })).body as any;
  check(projAfter.status === "in_progress", "project moves to in_progress on award");

  const foundContractors = (await api("GET", "/api/contractors/search", { token: owner.token })).body as any[];
  check(foundContractors.some((c) => c.userId === contractor.userId), `owner contractor search returns ${foundContractors.length} result(s)`);

  // --- S9: Admin, trust & safety, DPDP ---
  console.log("\nS9 · Admin, trust & safety");
  const ready = await api("GET", "/api/readyz");
  check(ready.status === 200 && ready.body.db === true, "GET /readyz → ready (db reachable)");

  const report = await api("POST", "/api/reports", {
    token: worker.token,
    body: { targetType: "user", targetId: contractor.userId, reason: "Spam messages" },
  });
  check(report.status === 201 && report.body.status === "open", "worker files an abuse report");

  const exportRes = (await api("GET", "/api/me/export", { token: worker.token })).body as any;
  check(!!exportRes.user && Array.isArray(exportRes.applications), "DPDP data export returns the user's data");

  const adminUser = await signIn("+919000000009", "admin");
  check(!!adminUser.token, "admin OTP sign-in (dev)");

  const stats = (await api("GET", "/api/admin/stats", { token: adminUser.token })).body as any;
  check(stats.workers >= 1 && stats.contractors >= 1 && stats.owners >= 1 && stats.hires >= 1 && stats.openReports >= 1,
    `admin stats: ${stats.totalUsers} users, ${stats.hires} hire(s), fillRate ${stats.fillRate}, ${stats.openReports} report(s)`);

  const queue = await api("GET", "/api/admin/verifications", { token: adminUser.token });
  check(queue.status === 200 && Array.isArray(queue.body), `verification queue reachable (${(queue.body as any[]).length} pending)`);

  const decide = await api("POST", `/api/admin/verifications/${worker.userId}`, { token: adminUser.token, body: { decision: "approved" } });
  check(decide.status === 204, "admin decides a verification");

  const reports = (await api("GET", "/api/admin/reports", { token: adminUser.token })).body as any[];
  check(reports.some((r) => r.reason === "Spam messages"), "admin sees the filed report");

  const suspend = await api("POST", `/api/admin/users/${owner.userId}/suspend`, { token: adminUser.token });
  check(suspend.status === 204, "admin suspends a user");
  const suspendedCall = await api("GET", "/api/me", { token: owner.token });
  check(suspendedCall.status === 403, "suspended account is blocked mid-session (403)");

  const denied = await api("GET", "/api/admin/stats", { token: worker.token });
  check(denied.status === 403, "non-admin → 403 on admin route (RBAC)");

  const temp = await signIn("+919000000099", "worker");
  const del = await api("DELETE", "/api/me", { token: temp.token });
  check(del.status === 204, "DPDP account deletion");
  const afterDel = await api("GET", "/api/me", { token: temp.token });
  check(afterDel.status === 401, "erased account can no longer authenticate (PII scrubbed)");

  const users = (await api("GET", "/api/admin/users?pageSize=100", { token: adminUser.token })).body as any;
  check(users.total >= 3 && (users.items as any[]).some((u) => u.role === "worker" && u.name === "Raju Kumar"),
    `admin users list (${users.total} users, names resolved)`);
  const ajobs = (await api("GET", "/api/admin/jobs", { token: adminUser.token })).body as any[];
  check(ajobs.some((j) => j.id === jobId && j.contractorName === "Anil"), `admin jobs list (${ajobs.length})`);
  const apayouts = (await api("GET", "/api/admin/payouts", { token: adminUser.token })).body as any[];
  check(apayouts.length >= 1 && apayouts[0].amountPaise === 115000 && apayouts[0].workerName === "Raju Kumar", "admin payouts list");
  const audit = (await api("GET", "/api/admin/audit", { token: adminUser.token })).body as any[];
  check(audit.some((a) => a.action === "payment.payout"), `admin audit log (${audit.length} entries)`);
  const unsus = await api("POST", `/api/admin/users/${owner.userId}/unsuspend`, { token: adminUser.token });
  check(unsus.status === 204, "admin reactivates the suspended user");
  const reCall = await api("GET", "/api/me", { token: owner.token });
  check(reCall.status === 200, "reactivated account can authenticate again");

  // --- Save / bookmark ---
  console.log("\nS3 · Save/bookmark");
  const save = await api("POST", `/api/jobs/${jobId}/save`, { token: worker.token });
  const saved = (await api("GET", "/api/me/saved-jobs", { token: worker.token })).body as any[];
  check(save.status === 204 && saved.some((j) => j.id === jobId), "save + GET /me/saved-jobs");

  server.close();

  console.log(`\n${failures === 0 ? "✅ ALL CHECKS PASSED" : `❌ ${failures} CHECK(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
