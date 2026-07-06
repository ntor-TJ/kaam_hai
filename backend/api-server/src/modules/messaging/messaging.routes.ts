import { conversationsTable, db, messagesTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, asc, count, desc, eq, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";

import { emit } from "../../lib/events";
import { badRequest, forbidden, notFound, parse } from "../../lib/http";
import { personBriefs } from "../../lib/person";
import { requireAuth } from "../../middlewares/auth";

const router: IRouter = Router();

/** Canonical (userA, userB) ordering so find-or-create is stable. */
const pair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

async function loadParticipant(conversationId: string, userId: string) {
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId))
    .limit(1);
  if (!conv) throw notFound("Conversation not found");
  if (conv.userAId !== userId && conv.userBId !== userId) {
    throw forbidden("Not your conversation");
  }
  return conv;
}

// ---- Open (find-or-create) a conversation ---------------------------------
const conversationInputSchema = z.object({
  otherUserId: z.string().uuid(),
  jobId: z.string().uuid().optional(),
});

router.post("/conversations", requireAuth, async (req, res) => {
  const { otherUserId, jobId } = parse(conversationInputSchema, req.body);
  const me = req.user!.id;
  if (otherUserId === me) throw forbidden("Cannot message yourself");
  const [a, b] = pair(me, otherUserId);

  const [existing] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.userAId, a), eq(conversationsTable.userBId, b)))
    .limit(1);
  if (existing) {
    res.json(existing);
    return;
  }

  const [created] = await db
    .insert(conversationsTable)
    .values({ userAId: a, userBId: b, jobId: jobId ?? null })
    .returning();
  res.json(created);
});

// ---- List my conversations -------------------------------------------------
router.get("/conversations", requireAuth, async (req, res) => {
  const me = req.user!.id;
  const convos = await db
    .select()
    .from(conversationsTable)
    .where(or(eq(conversationsTable.userAId, me), eq(conversationsTable.userBId, me)))
    .orderBy(desc(conversationsTable.lastMessageAt), desc(conversationsTable.createdAt));

  const otherIds = convos.map((c) => (c.userAId === me ? c.userBId : c.userAId));
  const briefs = await personBriefs(otherIds);

  const views = await Promise.all(
    convos.map(async (c) => {
      const otherId = c.userAId === me ? c.userBId : c.userAId;
      const [last] = await db
        .select({ body: messagesTable.body, mediaUrl: messagesTable.mediaUrl })
        .from(messagesTable)
        .where(eq(messagesTable.conversationId, c.id))
        .orderBy(desc(messagesTable.createdAt))
        .limit(1);
      const [unreadRow] = await db
        .select({ n: count() })
        .from(messagesTable)
        .where(
          and(
            eq(messagesTable.conversationId, c.id),
            ne(messagesTable.senderId, me),
            isNull(messagesTable.readAt),
          ),
        );
      return {
        id: c.id,
        jobId: c.jobId,
        otherUser: briefs.get(otherId) ?? { userId: otherId, name: null, photoUrl: null, role: "" },
        lastMessageBody: last ? (last.body ?? (last.mediaUrl ? "[media]" : null)) : null,
        lastMessageAt: c.lastMessageAt,
        unread: unreadRow?.n ?? 0,
      };
    }),
  );
  res.json(views);
});

// ---- Messages --------------------------------------------------------------
router.get("/conversations/:id/messages", requireAuth, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await loadParticipant(id, req.user!.id);
  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(asc(messagesTable.createdAt))
    .limit(100);
  res.json(messages);
});

const messageInputSchema = z.object({
  body: z.string().optional(),
  kind: z.enum(["text", "image", "voice"]).optional(),
  mediaUrl: z.string().optional(),
});

router.post("/conversations/:id/messages", requireAuth, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const conv = await loadParticipant(id, req.user!.id);
  const input = parse(messageInputSchema, req.body);
  if (!input.body && !input.mediaUrl) {
    throw badRequest("empty_message", "A message needs text or media");
  }

  const me = req.user!.id;
  const [message] = await db
    .insert(messagesTable)
    .values({
      conversationId: id,
      senderId: me,
      kind: input.kind ?? "text",
      body: input.body ?? null,
      mediaUrl: input.mediaUrl ?? null,
    })
    .returning();
  await db
    .update(conversationsTable)
    .set({ lastMessageAt: new Date() })
    .where(eq(conversationsTable.id, id));

  const toUserId = conv.userAId === me ? conv.userBId : conv.userAId;
  emit("MessageSent", {
    conversationId: id,
    fromUserId: me,
    toUserId,
    preview: input.body?.slice(0, 80) ?? "Sent an attachment",
  });

  res.json(message);
});

router.post("/conversations/:id/read", requireAuth, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await loadParticipant(id, req.user!.id);
  await db
    .update(messagesTable)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messagesTable.conversationId, id),
        ne(messagesTable.senderId, req.user!.id),
        isNull(messagesTable.readAt),
      ),
    );
  res.status(204).end();
});

// ---- Realtime token (managed provider scaffold) ---------------------------
router.get("/realtime/token", requireAuth, async (req, res) => {
  // Production mints a scoped token from Ably/Pusher for the user's channels.
  const hasProvider = Boolean(process.env["ABLY_API_KEY"]);
  res.json({
    token: `dev-${req.user!.id}`,
    channelPrefix: "kaamhai:conv:",
    provider: hasProvider ? "ably" : "none",
  });
});

export default router;
