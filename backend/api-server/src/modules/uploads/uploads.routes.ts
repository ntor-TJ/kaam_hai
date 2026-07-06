import { Router, type IRouter } from "express";
import { z } from "zod";

import { requireAuth } from "../../middlewares/auth";
import { parse } from "../../lib/http";
import { mediaProvider } from "./media.service";

const router: IRouter = Router();

const uploadSchema = z.object({
  kind: z.enum(["profile_photo", "license", "certificate"]),
  contentType: z.string().min(1),
});

/** Issue a (signed) upload target for a profile photo, license, or certificate. */
router.post("/uploads", requireAuth, async (req, res) => {
  const input = parse(uploadSchema, req.body);
  const target = await mediaProvider.createUploadTarget(
    input.kind,
    input.contentType,
  );
  res.json(target);
});

export default router;
