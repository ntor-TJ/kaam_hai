import {
  applicationsTable,
  attendanceTable,
  db,
  jobsTable,
  tradesTable,
  workerProfilesTable,
  workerSkillsTable,
} from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { config } from "../../config";
import { emit } from "../../lib/events";
import { forbidden, notFound, parse } from "../../lib/http";
import { requireAuth, requireRole } from "../../middlewares/auth";
import { haversineKm } from "../jobs/geo";

const router: IRouter = Router();

/** Today's date in IST (YYYY-MM-DD) — attendance is bucketed per calendar day. */
const istDate = (): string =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// day-fraction (attendance) and pay-factor (earnings) per status.
const DAY_VALUE: Record<string, number> = { full_day: 1, half_day: 0.5, overtime: 1, absent: 0 };
const PAY_FACTOR: Record<string, number> = { full_day: 1, half_day: 0.5, overtime: 1.5, absent: 0 };

const attendanceStatusSchema = z.enum(["full_day", "half_day", "absent", "overtime"]);

// ---- Worker: geo-fenced check-in ------------------------------------------
const checkInSchema = z.object({
  jobId: z.string().uuid(),
  lat: z.number(),
  lng: z.number(),
});

router.post(
  "/attendance/check-in",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const { jobId, lat, lng } = parse(checkInSchema, req.body);
    const workerId = req.user!.id;

    // Must be hired (an accepted application) for this job.
    const [hired] = await db
      .select({ id: applicationsTable.id })
      .from(applicationsTable)
      .where(
        and(
          eq(applicationsTable.jobId, jobId),
          eq(applicationsTable.workerId, workerId),
          eq(applicationsTable.status, "accepted"),
        ),
      )
      .limit(1);
    if (!hired) throw forbidden("You are not hired for this job");

    const [job] = await db
      .select({ lat: jobsTable.lat, lng: jobsTable.lng })
      .from(jobsTable)
      .where(eq(jobsTable.id, jobId))
      .limit(1);
    if (!job) throw notFound("Job not found");

    // Geo-fence: only enforce when the job has known coordinates.
    if (job.lat != null && job.lng != null) {
      const metres = haversineKm(lat, lng, job.lat, job.lng) * 1000;
      if (metres > config.attendance.geofenceMeters) {
        throw forbidden(
          `You are ${Math.round(metres)}m from the site (must be within ${config.attendance.geofenceMeters}m)`,
        );
      }
    }

    const workDate = istDate();
    const [row] = await db
      .insert(attendanceTable)
      .values({
        jobId,
        workerId,
        workDate,
        status: "full_day",
        checkInAt: new Date(),
        checkInLat: lat,
        checkInLng: lng,
      })
      .onConflictDoUpdate({
        target: [
          attendanceTable.jobId,
          attendanceTable.workerId,
          attendanceTable.workDate,
        ],
        set: { checkInAt: new Date(), checkInLat: lat, checkInLng: lng },
      })
      .returning();

    emit("AttendanceMarked", { jobId, workerId, workDate, status: row!.status });
    res.json(row);
  },
);

// ---- Worker: check-out -----------------------------------------------------
const checkOutSchema = z.object({ jobId: z.string().uuid() });

router.post(
  "/attendance/check-out",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const { jobId } = parse(checkOutSchema, req.body);
    const [row] = await db
      .update(attendanceTable)
      .set({ checkOutAt: new Date() })
      .where(
        and(
          eq(attendanceTable.jobId, jobId),
          eq(attendanceTable.workerId, req.user!.id),
          eq(attendanceTable.workDate, istDate()),
        ),
      )
      .returning();
    if (!row) throw notFound("No check-in found for today");
    res.json(row);
  },
);

// ---- Contractor: mark a status --------------------------------------------
router.patch(
  "/attendance/:id",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const id = parse(z.string().uuid(), req.params.id);
    const status = parse(
      z.object({ status: attendanceStatusSchema }),
      req.body,
    ).status;

    const [row] = await db
      .select({ att: attendanceTable, contractorId: jobsTable.contractorId })
      .from(attendanceTable)
      .innerJoin(jobsTable, eq(attendanceTable.jobId, jobsTable.id))
      .where(eq(attendanceTable.id, id))
      .limit(1);
    if (!row) throw notFound("Attendance not found");
    if (row.contractorId !== req.user!.id) throw forbidden("Not your job");

    const [updated] = await db
      .update(attendanceTable)
      .set({ status })
      .where(eq(attendanceTable.id, id))
      .returning();
    emit("AttendanceMarked", {
      jobId: row.att.jobId,
      workerId: row.att.workerId,
      workDate: row.att.workDate,
      status,
    });
    res.json(updated);
  },
);

// ---- Contractor: daily roster ---------------------------------------------
const rosterQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  jobId: z.string().uuid().optional(),
});

router.get(
  "/attendance",
  requireAuth,
  requireRole("contractor"),
  async (req, res) => {
    const { date, jobId } = parse(rosterQuerySchema, req.query);
    const workDate = date ?? istDate();

    const rows = await db
      .select({
        att: attendanceTable,
        jobTitle: jobsTable.title,
        wName: workerProfilesTable.name,
        wPhoto: workerProfilesTable.photoUrl,
        wExp: workerProfilesTable.experienceYears,
        wRating: workerProfilesTable.ratingAvg,
        wTradeCode: tradesTable.code,
      })
      .from(attendanceTable)
      .innerJoin(jobsTable, eq(attendanceTable.jobId, jobsTable.id))
      .leftJoin(
        workerProfilesTable,
        eq(attendanceTable.workerId, workerProfilesTable.userId),
      )
      .leftJoin(
        workerSkillsTable,
        and(
          eq(workerSkillsTable.workerId, attendanceTable.workerId),
          eq(workerSkillsTable.isPrimary, true),
        ),
      )
      .leftJoin(tradesTable, eq(tradesTable.id, workerSkillsTable.tradeId))
      .where(
        and(
          eq(jobsTable.contractorId, req.user!.id),
          eq(attendanceTable.workDate, workDate),
          ...(jobId ? [eq(attendanceTable.jobId, jobId)] : []),
        ),
      )
      .orderBy(desc(attendanceTable.checkInAt));

    res.json(
      rows.map((r) => ({
        id: r.att.id,
        jobId: r.att.jobId,
        jobTitle: r.jobTitle,
        workDate: r.att.workDate,
        status: r.att.status,
        checkInAt: r.att.checkInAt,
        checkOutAt: r.att.checkOutAt,
        worker: {
          userId: r.att.workerId,
          name: r.wName ?? "Worker",
          photoUrl: r.wPhoto,
          experienceYears: r.wExp ?? 0,
          ratingAvg: r.wRating ?? 0,
          primaryTradeCode: r.wTradeCode,
        },
      })),
    );
  },
);

// ---- Worker: attendance history + earnings --------------------------------
router.get(
  "/me/attendance",
  requireAuth,
  requireRole("worker"),
  async (req, res) => {
    const rows = await db
      .select({
        att: attendanceTable,
        jobTitle: jobsTable.title,
        rate: jobsTable.rate,
        wageType: jobsTable.wageType,
      })
      .from(attendanceTable)
      .innerJoin(jobsTable, eq(attendanceTable.jobId, jobsTable.id))
      .where(eq(attendanceTable.workerId, req.user!.id))
      .orderBy(desc(attendanceTable.workDate));

    let daysWorked = 0;
    let totalEarned = 0;
    const items = rows.map((r) => {
      const earned = Math.round(r.rate * (PAY_FACTOR[r.att.status] ?? 0));
      daysWorked += DAY_VALUE[r.att.status] ?? 0;
      totalEarned += earned;
      return {
        id: r.att.id,
        jobId: r.att.jobId,
        jobTitle: r.jobTitle,
        workDate: r.att.workDate,
        status: r.att.status,
        rate: r.rate,
        wageType: r.wageType,
        earned,
      };
    });

    res.json({ summary: { daysWorked, totalEarned }, items });
  },
);

export default router;
