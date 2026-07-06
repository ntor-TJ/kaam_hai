import {
  auditLogsTable,
  contractorProfilesTable,
  db,
  ownerProfilesTable,
  tradesTable,
  usersTable,
  workerProfilesTable,
  workerSkillsTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { config } from "../../config";
import { requireAuth, requireRole } from "../../middlewares/auth";
import { badRequest, notFound, parse } from "../../lib/http";

const router: IRouter = Router();

const wageTypeSchema = z.enum(["daily", "monthly", "piece"]);

/**
 * Whether the signed-in user has a role-specific profile row and whether it has
 * the minimum fields to use the app. Drives post-login onboarding routing.
 */
async function profileState(
  userId: string,
  role: string,
): Promise<{ hasProfile: boolean; profileComplete: boolean }> {
  if (role === "worker") {
    const [p] = await db
      .select({ name: workerProfilesTable.name })
      .from(workerProfilesTable)
      .where(eq(workerProfilesTable.userId, userId))
      .limit(1);
    if (!p) return { hasProfile: false, profileComplete: false };
    const [skill] = await db
      .select({ id: workerSkillsTable.id })
      .from(workerSkillsTable)
      .where(eq(workerSkillsTable.workerId, userId))
      .limit(1);
    return { hasProfile: true, profileComplete: Boolean(p.name) && Boolean(skill) };
  }
  if (role === "contractor") {
    const [p] = await db
      .select({ name: contractorProfilesTable.name })
      .from(contractorProfilesTable)
      .where(eq(contractorProfilesTable.userId, userId))
      .limit(1);
    return { hasProfile: Boolean(p), profileComplete: Boolean(p?.name) };
  }
  if (role === "owner") {
    const [p] = await db
      .select({ name: ownerProfilesTable.name })
      .from(ownerProfilesTable)
      .where(eq(ownerProfilesTable.userId, userId))
      .limit(1);
    return { hasProfile: Boolean(p), profileComplete: Boolean(p?.name) };
  }
  return { hasProfile: true, profileComplete: true };
}

router.get("/me", requireAuth, async (req, res) => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user!.id))
    .limit(1);
  if (!user) throw notFound("User not found");
  const flags = await profileState(user.id, user.role);
  res.json({
    id: user.id,
    phone: user.phone,
    role: user.role,
    language: user.language,
    status: user.status,
    ...flags,
  });
});

// ---- Worker profile (with multi-skill) -------------------------------------
const workerSkillInputSchema = z.object({
  tradeId: z.string().uuid(),
  isPrimary: z.boolean().optional(),
  wageType: wageTypeSchema.optional(),
  rate: z.number().int().optional(),
});

const workerProfileSchema = z.object({
  name: z.string().min(1),
  photoUrl: z.string().url().optional(),
  experienceYears: z.number().int().min(0).optional(),
  languages: z.array(z.string()).optional(),
  homeLocalityId: z.string().uuid().optional(),
  defaultWageType: wageTypeSchema.optional(),
  expectedDayRate: z.number().int().optional(),
  upiVpa: z.string().regex(/^[\w.\-]+@[a-zA-Z]{2,}$/, "Enter a valid UPI ID").optional(),
  primaryTradeId: z.string().uuid().optional(),
  skills: z.array(workerSkillInputSchema).optional(),
});

type SkillInput = z.infer<typeof workerSkillInputSchema>;

/** Dedupe by trade (last wins) and guarantee exactly one primary skill. */
function normalizeSkills(skills: SkillInput[]): SkillInput[] {
  const byTrade = new Map<string, SkillInput>();
  for (const s of skills) byTrade.set(s.tradeId, s);
  const list = [...byTrade.values()];
  if (list.length && !list.some((s) => s.isPrimary)) list[0]!.isPrimary = true;
  // Only the first primary stays primary.
  let seenPrimary = false;
  for (const s of list) {
    if (s.isPrimary && !seenPrimary) seenPrimary = true;
    else s.isPrimary = false;
  }
  return list;
}

router.put(
  "/me/worker-profile",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const userId = req.user!.id;
    const input = parse(workerProfileSchema, req.body);

    // Back-compat: primaryTradeId is shorthand for a single primary skill.
    const rawSkills =
      input.skills ??
      (input.primaryTradeId
        ? [{ tradeId: input.primaryTradeId, isPrimary: true }]
        : undefined);
    const skillsProvided = rawSkills !== undefined;
    const skills = skillsProvided ? normalizeSkills(rawSkills!) : [];

    // Validate every trade exists before mutating anything.
    if (skills.length) {
      const tradeIds = skills.map((s) => s.tradeId);
      const found = await db
        .select({ id: tradesTable.id })
        .from(tradesTable)
        .where(inArray(tradesTable.id, tradeIds));
      if (found.length !== tradeIds.length) {
        throw badRequest("invalid_trade", "One or more trades do not exist");
      }
    }

    const values = {
      userId,
      name: input.name,
      photoUrl: input.photoUrl ?? null,
      experienceYears: input.experienceYears ?? 0,
      languages: input.languages ?? [],
      homeLocalityId: input.homeLocalityId ?? null,
      defaultWageType: input.defaultWageType ?? ("daily" as const),
      expectedDayRate: input.expectedDayRate ?? null,
      upiVpa: input.upiVpa ?? null,
    };

    const saved = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(workerProfilesTable)
        .values(values)
        .onConflictDoUpdate({
          target: workerProfilesTable.userId,
          set: {
            name: values.name,
            photoUrl: values.photoUrl,
            experienceYears: values.experienceYears,
            languages: values.languages,
            homeLocalityId: values.homeLocalityId,
            defaultWageType: values.defaultWageType,
            expectedDayRate: values.expectedDayRate,
            upiVpa: values.upiVpa,
            updatedAt: new Date(),
          },
        })
        .returning();

      if (skillsProvided) {
        await tx
          .delete(workerSkillsTable)
          .where(eq(workerSkillsTable.workerId, userId));
        if (skills.length) {
          await tx.insert(workerSkillsTable).values(
            skills.map((s) => ({
              workerId: userId,
              tradeId: s.tradeId,
              isPrimary: s.isPrimary ?? false,
              wageType: s.wageType ?? ("daily" as const),
              rate: s.rate ?? null,
            })),
          );
        }
      }
      return row;
    });

    res.json(saved);
  },
);

const availabilitySchema = z.object({
  isAvailable: z.boolean(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

router.put(
  "/me/availability",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const input = parse(availabilitySchema, req.body);
    await db
      .update(workerProfilesTable)
      .set({
        isAvailable: input.isAvailable,
        lastLat: input.lat ?? null,
        lastLng: input.lng ?? null,
        updatedAt: new Date(),
      })
      .where(eq(workerProfilesTable.userId, req.user!.id));
    res.status(204).end();
  },
);

// ---- Contractor profile ----------------------------------------------------
const contractorProfileSchema = z.object({
  name: z.string().min(1),
  company: z.string().optional(),
  photoUrl: z.string().url().optional(),
  officeLocalityId: z.string().uuid().optional(),
  officeLat: z.number().optional(),
  officeLng: z.number().optional(),
  gstNumber: z.string().optional(),
  licenseUrl: z.string().url().optional(),
});

router.put(
  "/me/contractor-profile",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const userId = req.user!.id;
    const input = parse(contractorProfileSchema, req.body);
    const values = {
      userId,
      name: input.name,
      company: input.company ?? null,
      photoUrl: input.photoUrl ?? null,
      officeLocalityId: input.officeLocalityId ?? null,
      officeLat: input.officeLat ?? null,
      officeLng: input.officeLng ?? null,
      gstNumber: input.gstNumber ?? null,
      licenseUrl: input.licenseUrl ?? null,
    };
    const [saved] = await db
      .insert(contractorProfilesTable)
      .values(values)
      .onConflictDoUpdate({
        target: contractorProfilesTable.userId,
        set: { ...values, updatedAt: new Date() },
      })
      .returning();
    res.json(saved);
  },
);

// ---- Owner profile ---------------------------------------------------------
const ownerProfileSchema = z.object({
  name: z.string().min(1),
  photoUrl: z.string().url().optional(),
  localityId: z.string().uuid().optional(),
});

router.put(
  "/me/owner-profile",
  requireAuth,
  requireRole("owner"),
  async (req, res) => {
    const userId = req.user!.id;
    const input = parse(ownerProfileSchema, req.body);
    const values = {
      userId,
      name: input.name,
      photoUrl: input.photoUrl ?? null,
      localityId: input.localityId ?? null,
    };
    const [saved] = await db
      .insert(ownerProfilesTable)
      .values(values)
      .onConflictDoUpdate({
        target: ownerProfilesTable.userId,
        set: { ...values, updatedAt: new Date() },
      })
      .returning();
    res.json(saved);
  },
);

// ---- KYC verification (worker) --------------------------------------------
const verificationSchema = z.object({
  aadhaarNumber: z.string().regex(/^\d{12}$/, "Aadhaar must be 12 digits").optional(),
  eshramId: z.string().optional(),
  bocwId: z.string().optional(),
});

router.post(
  "/me/verification",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const userId = req.user!.id;
    const input = parse(verificationSchema, req.body);

    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (input.aadhaarNumber) {
      // Never store the raw number — keep a masked form + a verification state.
      update["aadhaarMasked"] = `XXXX-XXXX-${input.aadhaarNumber.slice(-4)}`;
      // Real KUA is async (→ pending). No provider configured in dev → mock verified.
      update["aadhaarStatus"] = config.isProduction ? "pending" : "verified";
    }
    if (input.eshramId !== undefined) update["eshramId"] = input.eshramId;
    if (input.bocwId !== undefined) update["bocwId"] = input.bocwId;

    const [saved] = await db
      .update(workerProfilesTable)
      .set(update)
      .where(eq(workerProfilesTable.userId, userId))
      .returning({
        aadhaarStatus: workerProfilesTable.aadhaarStatus,
        aadhaarMasked: workerProfilesTable.aadhaarMasked,
        eshramId: workerProfilesTable.eshramId,
        bocwId: workerProfilesTable.bocwId,
      });
    if (!saved) {
      throw badRequest("no_profile", "Create your worker profile first");
    }

    await db.insert(auditLogsTable).values({
      actorId: userId,
      action: "verification.submit",
      entityType: "worker_profile",
      entityId: userId,
      metadata: {
        aadhaar: Boolean(input.aadhaarNumber),
        eshram: Boolean(input.eshramId),
        bocw: Boolean(input.bocwId),
      },
      ip: req.ip ?? null,
    });

    res.json(saved);
  },
);

export default router;
