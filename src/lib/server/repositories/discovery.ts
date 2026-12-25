import { and, desc, eq, sql, inArray } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  events,
  projectEvents,
  projects,
  projectTags,
  tags,
} from "$lib/server/db/schema";
import { ensure, memberCondition, type Tx } from "$lib/server/community/access";

export function listPublishedEvents() {
  return getDb()
    .select({
      id: events.id,
      title: events.title,
      description: events.description,
      startAt: events.startAt,
      endAt: events.endAt,
    })
    .from(events)
    .where(eq(events.status, "published"))
    .orderBy(desc(events.startAt), events.id);
}

export async function projectEventChoices(projectId: string) {
  return getDb()
    .select({ id: events.id, title: events.title })
    .from(projectEvents)
    .innerJoin(events, eq(events.id, projectEvents.eventId))
    .where(
      and(
        eq(projectEvents.projectId, projectId),
        eq(events.status, "published"),
      ),
    )
    .orderBy(events.title);
}

export async function replaceProjectEvents(
  tx: Tx,
  projectId: string,
  ids?: string[],
) {
  if (ids === undefined) return;
  const unique = [...new Set(ids)];
  const published = tx
    .select({ id: events.id })
    .from(events)
    .where(eq(events.status, "published"));
  if (unique.length) {
    const valid = await tx
      .select({ id: events.id })
      .from(events)
      .where(and(inArray(events.id, unique), eq(events.status, "published")));
    ensure(
      valid.length === unique.length,
      400,
      "イベントが公開されていません。選択し直してください。",
    );
  }
  // 編集画面に表示されなかった非公開イベントの関連は管理者の再公開に備えて保持する。
  await tx
    .delete(projectEvents)
    .where(
      and(
        eq(projectEvents.projectId, projectId),
        inArray(projectEvents.eventId, published),
      ),
    );
  if (unique.length)
    await tx
      .insert(projectEvents)
      .values(unique.map((eventId) => ({ projectId, eventId })))
      .onConflictDoNothing();
}

export function listTags() {
  const count = sql<number>`count(distinct ${projectTags.projectId})::int`;
  return getDb()
    .select({ name: sql<string>`min(${tags.name})`, count })
    .from(tags)
    .innerJoin(projectTags, eq(projectTags.tagId, tags.id))
    .innerJoin(projects, eq(projects.id, projectTags.projectId))
    .where(eq(projects.status, "published"))
    .groupBy(sql`lower(${tags.name})`)
    .orderBy(desc(count), sql`min(${tags.name})`);
}

export async function editorChoices(projectId?: string) {
  const [events, tags, selected] = await Promise.all([
    listPublishedEvents(),
    listTags(),
    projectId ? projectEventChoices(projectId) : [],
  ]);
  return {
    events: events.map(({ id, title }) => ({ id, title })),
    tags,
    selected: selected.map((e) => e.id),
  };
}

export function listProjectChoices(userId?: string) {
  return getDb()
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(
      and(
        eq(projects.status, "published"),
        userId ? memberCondition(userId) : undefined,
      ),
    )
    .orderBy(desc(projects.updatedAt), projects.id);
}
