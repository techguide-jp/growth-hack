import { and, eq, or, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  projectMembers,
  projects,
  events,
  timelinePosts,
} from "$lib/server/db/schema";

export type DB = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

export class CommunityError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function ensure(
  value: unknown,
  status: number,
  message: string,
): asserts value {
  if (!value) throw new CommunityError(status, message);
}

export async function publicProject(id: string, db: DB | Tx = getDb()) {
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.status, "published")));
  ensure(project, 404, "公開中の作品が見つかりません。");
  return project;
}

export async function ownerProject(
  id: string,
  userId: string,
  db: DB | Tx = getDb(),
) {
  const [project] = await db.select().from(projects).where(eq(projects.id, id));
  ensure(project, 404, "作品が見つかりません。");
  ensure(project.ownerUserId === userId, 403, "オーナーのみ操作できます。");
  return project;
}

// 承認されたメンバーだけが作品名義で投稿できる。申請だけでは参加扱いにしない。
export const memberCondition = (userId: string) =>
  or(
    eq(projects.ownerUserId, userId),
    sql`exists (select 1 from ${projectMembers} where ${projectMembers.projectId}=${projects.id} and ${projectMembers.userId}=${userId} and ${projectMembers.memberRole} in ('owner','contributor'))`,
  )!;

export async function requireContributor(
  id: string,
  userId: string,
  db: DB | Tx = getDb(),
) {
  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, id),
        eq(projects.status, "published"),
        memberCondition(userId),
      ),
    );
  ensure(project, 403, "公開中の作品のメンバーのみ操作できます。");
  return project;
}

export async function publishedEvent(id: string, db: DB | Tx = getDb()) {
  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, id), eq(events.status, "published")));
  ensure(event, 404, "イベントが見つかりません。");
  return event;
}

// 自動投稿に複製された情報も公開取り下げの対象。ユーザーが独立して投稿した本文は全公開のまま。
export function visiblePosts() {
  return and(
    eq(timelinePosts.isHidden, false),
    sql`(
    ${timelinePosts.type} in ('progress','question','showcase') or exists (
      select 1 from ${projects} where ${projects.id}=${timelinePosts.projectId} and ${projects.status}='published'
    ))`,
    sql`(${timelinePosts.eventId} is null or exists (
      select 1 from ${events} where ${events.id}=${timelinePosts.eventId} and ${events.status}='published'
    ))`,
  )!;
}
