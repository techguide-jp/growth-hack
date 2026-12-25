import { and, desc, eq, or, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  users,
  events,
  announcements,
  projectEvents,
  projectMembers,
  projects,
  updates,
  timelinePosts,
  messages,
  conversations,
  supportRecords,
  emailOutbox,
} from "$lib/server/db/schema";
import {
  createEventInputSchema,
  type CreateAnnouncementInput,
  type CreateEventInput,
} from "$lib/shared/domain";
import { ensure, publishedEvent } from "./access";
import { notify } from "./notifications";

export async function requireOperator(userId: string) {
  const [admin] = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "admin")));
  ensure(admin, 403, "運営者のみ操作できます。");
}
export async function saveEvent(
  userId: string,
  input: Partial<CreateEventInput>,
  id?: string,
) {
  await requireOperator(userId);
  const db = getDb();
  const [current] = id
    ? await db.select().from(events).where(eq(events.id, id))
    : [];
  ensure(!id || current, 404, "イベントが見つかりません。");
  const parsed = createEventInputSchema.safeParse({
    ...current,
    startAt: current?.startAt.toISOString(),
    endAt: current?.endAt.toISOString(),
    ...input,
  });
  ensure(
    parsed.success,
    400,
    parsed.error?.issues[0].message ?? "イベントの入力を確認してください。",
  );
  const event = parsed.data,
    now = new Date(),
    published = event.status === "published";
  const values = {
    ...event,
    startAt: new Date(event.startAt),
    endAt: new Date(event.endAt),
    updatedAt: now,
    approvedAt: published ? (current?.approvedAt ?? now) : null,
    approvedByAdminId: published
      ? (current?.approvedByAdminId ?? userId)
      : null,
  };
  const [saved] = id
    ? await db.update(events).set(values).where(eq(events.id, id)).returning()
    : await db
        .insert(events)
        .values({ id: crypto.randomUUID(), createdByUserId: userId, ...values })
        .returning();
  return saved;
}
export async function announce(userId: string, input: CreateAnnouncementInput) {
  await requireOperator(userId);
  return getDb().transaction(async (tx) => {
    const eventId = input.targetType === "event" ? input.eventId : null;
    ensure(
      input.targetType === "all" || eventId,
      400,
      "イベントを指定してください。",
    );
    if (eventId) await publishedEvent(eventId, tx);
    const [row] = await tx
      .insert(announcements)
      .values({
        ...input,
        id: crypto.randomUUID(),
        eventId,
        createdByUserId: userId,
      })
      .returning();
    const recipients = eventId
      ? (
          await tx
            .select({
              owner: projects.ownerUserId,
              member: projectMembers.userId,
            })
            .from(projectEvents)
            .innerJoin(projects, eq(projects.id, projectEvents.projectId))
            .leftJoin(projectMembers, eq(projectMembers.projectId, projects.id))
            .where(
              and(
                eq(projectEvents.eventId, eventId),
                eq(projects.status, "published"),
              ),
            )
        ).flatMap((r) => (r.member ? [r.owner, r.member] : [r.owner]))
      : (await tx.select({ id: users.id }).from(users)).map((r) => r.id);
    await notify(
      tx,
      recipients,
      userId,
      "announcement",
      eventId
        ? "参加イベントにお知らせがあります。"
        : "運営からのお知らせがあります。",
      (eventId ? "/events/" + eventId : "/events") + "#notice-" + row.id,
    );
    return row;
  });
}
export function notices(eventId?: string | null) {
  return getDb()
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      publishedAt: announcements.publishedAt,
      eventId: announcements.eventId,
    })
    .from(announcements)
    .leftJoin(events, eq(events.id, announcements.eventId))
    .where(
      or(
        eq(announcements.targetType, "all"),
        eventId
          ? and(
              eq(announcements.targetType, "event"),
              eq(events.id, eventId),
              eq(events.status, "published"),
            )
          : undefined,
      ),
    )
    .orderBy(desc(announcements.publishedAt));
}
export async function adminData(userId: string) {
  await requireOperator(userId);
  const db = getDb();
  const [allEvents, allNotices, metrics] = await Promise.all([
    db.select().from(events).orderBy(desc(events.startAt)),
    db.select().from(announcements).orderBy(desc(announcements.publishedAt)),
    db
      .select({
        projects: db.$count(projects),
        published: db.$count(projects, eq(projects.status, "published")),
        progress: db.$count(timelinePosts, eq(timelinePosts.type, "progress")),
        questions: db.$count(timelinePosts, eq(timelinePosts.type, "question")),
        solved: db.$count(
          timelinePosts,
          and(
            eq(timelinePosts.type, "question"),
            eq(timelinePosts.status, "solved"),
          ),
        ),
        direct: db.$count(conversations, eq(conversations.type, "direct")),
        active: db.$count(
          conversations,
          and(
            eq(conversations.type, "project"),
            sql`exists(select 1 from messages m where m.conversation_id=${conversations.id} and m.created_at>now()-interval '30 days')`,
          ),
        ),
        yen: sql<number>`(select coalesce(sum(amount_jpy),0) from support_records where status='confirmed')`.mapWith(
          Number,
        ),
        posts: db.$count(
          timelinePosts,
          sql`${timelinePosts.type} in ('progress','question','showcase')`,
        ),
        updates: db.$count(updates),
        support: db.$count(
          supportRecords,
          eq(supportRecords.status, "confirmed"),
        ),
        messages: db.$count(messages),
        queued: db.$count(emailOutbox, eq(emailOutbox.status, "queued")),
        failed: db.$count(emailOutbox, eq(emailOutbox.status, "failed")),
      })
      .from(users)
      .limit(1),
  ]);
  return { events: allEvents, notices: allNotices, metrics: metrics[0] };
}
