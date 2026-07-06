import { Router, type IRouter } from "express";

import accountRouter from "../modules/account/account.routes";
import adminRouter from "../modules/admin/admin.routes";
import attendanceRouter from "../modules/attendance/attendance.routes";
import authRouter from "../modules/auth/auth.routes";
import catalogRouter from "../modules/catalog/catalog.routes";
import jobsRouter from "../modules/jobs/jobs.routes";
import messagingRouter from "../modules/messaging/messaging.routes";
import notificationsRouter from "../modules/notifications/notifications.routes";
import paymentsRouter from "../modules/payments/payments.routes";
import profileRouter from "../modules/profile/profile.routes";
import projectsRouter from "../modules/projects/projects.routes";
import ratingsRouter from "../modules/ratings/ratings.routes";
import uploadsRouter from "../modules/uploads/uploads.routes";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(profileRouter);
router.use(catalogRouter);
router.use(jobsRouter);
router.use(uploadsRouter);
router.use(notificationsRouter);
router.use(attendanceRouter);
router.use(paymentsRouter);
router.use(ratingsRouter);
router.use(messagingRouter);
router.use(projectsRouter);
router.use(accountRouter);
router.use(adminRouter);

export default router;
