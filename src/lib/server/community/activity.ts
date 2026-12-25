import { and, eq, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "$lib/server/db";
import {
  users,
  projects,
  userPresence,
  projectMembers,
  timelinePosts,
  comments,
  updates,
} from "$lib/server/db/schema";
import {
  optionalEntityIdSchema,
  optionalUrlFieldSchema,
} from "$lib/shared/domain";
import { requireContributor, visiblePosts } from "./access";
import { listTimelinePosts } from "../repositories/timeline";

export const profileInput = z.object({
  name: z.string().trim().min(1).max(100),
  bio: z.string().trim().max(1000).default(""),
  website: optionalUrlFieldSchema,
});
export const presenceInput = z.object({
  statusText: z.string().trim().max(100).optional(),
  nowProjectId: optionalEntityIdSchema,
});
export async function saveProfile(
  userId: string,
  input: z.infer<typeof profileInput>,
) {
  await getDb()
    .update(users)
    .set({
      displayName: input.name,
      bio: input.bio,
      website: input.website ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}
export async function presence(
  userId: string,
  input?: z.infer<typeof presenceInput>,
) {
  const now = new Date();
  if (input?.nowProjectId) await requireContributor(input.nowProjectId, userId);
  const fields = input
    ? {
        statusText: input.statusText || null,
        nowProjectId: input.nowProjectId ?? null,
      }
    : {};
  const values = { ...fields, lastSeenAt: now, updatedAt: now };
  await getDb()
    .insert(userPresence)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userPresence.userId, set: values });
}
export async function currentPresence(userId: string) {
  const [row] = await getDb()
    .select({
      statusText: userPresence.statusText,
      lastSeenAt: userPresence.lastSeenAt,
      projectId: projects.id,
      title: projects.title,
    })
    .from(userPresence)
    .leftJoin(
      projects,
      and(
        eq(userPresence.nowProjectId, projects.id),
        eq(projects.status, "published"),
      ),
    )
    .where(eq(userPresence.userId, userId));
  return row ?? null;
}

const dayMs = 86400000;
const jstDay = (time: number) =>
  new Date(time + 9 * 3600000).toISOString().slice(0, 10);
export function streak(days: Record<string, number>, now = new Date()) {
  const today = Date.parse(jstDay(now.getTime()) + "T00:00:00Z");
  let longest = 0,
    current = 0,
    previous = -Infinity;
  for (const key of Object.keys(days).sort()) {
    const day = Date.parse(key);
    if (day > today || !days[key]) continue;
    current = day - previous === dayMs ? current + 1 : 1;
    previous = day;
    longest = Math.max(longest, current);
  }
  // 今日の投稿がまだなくても、昨日まで続けていた連続日数は日付が変わるまで保持。
  const heatmap = Array.from({ length: 7 * 18 }, (_, i) => {
    const date = new Date(today - (125 - i) * dayMs).toISOString().slice(0, 10);
    return { date, count: days[date] ?? 0 };
  });
  return { current: today - previous <= dayMs ? current : 0, longest, heatmap };
}
export async function activityStats(
  target: { userId: string } | { projectId: string },
) {
  const db = getDb();
  const userId = "userId" in target ? target.userId : undefined;
  const projectId = "projectId" in target ? target.projectId : undefined;
  const postDay = sql<string>`to_char(${timelinePosts.createdAt} at time zone 'Asia/Tokyo','YYYY-MM-DD')`;
  const updateDay = sql<string>`to_char(${updates.publishedAt} at time zone 'Asia/Tokyo','YYYY-MM-DD')`;
  const [posts, changes, created, accepted, joined] = await Promise.all([
    db
      .select({
        date: postDay,
        count: sql<number>`count(*)::int`,
        progress: sql<number>`count(*) filter(where ${timelinePosts.type}='progress')::int`,
      })
      .from(timelinePosts)
      .where(
        and(
          visiblePosts(),
          inArray(timelinePosts.type, ["progress", "goal_completed"]),
          userId
            ? eq(timelinePosts.authorUserId, userId)
            : eq(timelinePosts.projectId, projectId!),
        ),
      )
      .groupBy(postDay),
    db
      .select({ date: updateDay, count: sql<number>`count(*)::int` })
      .from(updates)
      .innerJoin(projects, eq(projects.id, updates.projectId))
      .where(
        and(
          eq(projects.status, "published"),
          userId
            ? eq(updates.authorUserId, userId)
            : eq(updates.projectId, projectId!),
        ),
      )
      .groupBy(updateDay),
    userId
      ? db.$count(
          projects,
          and(
            eq(projects.ownerUserId, userId),
            eq(projects.status, "published"),
          ),
        )
      : 0,
    userId
      ? db
          .select({ id: comments.id })
          .from(timelinePosts)
          .innerJoin(comments, eq(comments.id, timelinePosts.acceptedCommentId))
          .where(and(visiblePosts(), eq(comments.authorUserId, userId)))
          .limit(1)
      : [],
    userId
      ? db
          .select({ id: projects.id })
          .from(projectMembers)
          .innerJoin(projects, eq(projectMembers.projectId, projects.id))
          .where(
            and(
              eq(projects.status, "published"),
              eq(projectMembers.userId, userId),
              eq(projectMembers.memberRole, "contributor"),
            ),
          )
          .limit(1)
      : [],
  ]);
  const days: Record<string, number> = {};
  for (const item of [...posts, ...changes])
    days[item.date] = (days[item.date] ?? 0) + item.count;
  const stats = streak(days);
  const badges = userId
    ? [
        created ? "初めての作品" : "",
        posts.reduce((n, r) => n + r.progress, 0) >= 10 ? "進捗10回" : "",
        accepted.length ? "初ベスト回答" : "",
        joined.length ? "初コラボ" : "",
        stats.longest >= 7 ? "7日連続" : "",
        stats.longest >= 30 ? "30日連続" : "",
      ].filter(Boolean)
    : [];
  return { ...stats, badges };
}

// 公開状態をフィードと共有し、取り下げた作品やイベントの見出しを履歴から漏らさない。
export async function activity(
  userId?: string,
  following = false,
  cursor?: string | null,
  limit = 20,
) {
  const posts = await listTimelinePosts({
    scope: following ? "following" : "global",
    viewerUserId: userId,
    cursor,
    limit: limit + 1,
  });
  return activitySummary(posts, limit);
}

export function activitySummary(
  posts: Awaited<ReturnType<typeof listTimelinePosts>>,
  limit: number,
) {
  return {
    items: posts.slice(0, limit).map((p) => ({
      id: p.id,
      type: p.type,
      author: p.author,
      project: p.project,
      createdAt: p.createdAt,
      title: p.title ?? p.body.slice(0, 64),
    })),
    nextCursor: posts.length > limit ? posts[limit - 1].id : null,
  };
}
