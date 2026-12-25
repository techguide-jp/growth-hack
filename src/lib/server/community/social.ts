import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import { users, follows, reviews, projects } from "$lib/server/db/schema";
import type { CreateReviewInput, FollowTargetType } from "$lib/shared/domain";
import { ensure, memberCondition, publicProject } from "./access";
import { notify } from "./notifications";

export async function setFollow(
  userId: string,
  targetType: FollowTargetType,
  targetId: string,
  active: boolean,
) {
  const db = getDb();
  if (active) {
    if (targetType === "user") {
      ensure(targetId !== userId, 400, "自分はフォローできません。");
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, targetId));
      ensure(user, 404, "ユーザーが見つかりません。");
    } else await publicProject(targetId);
    await db
      .insert(follows)
      .values({ followerUserId: userId, targetType, targetId })
      .onConflictDoNothing();
  } else
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.followerUserId, userId),
          eq(follows.targetType, targetType),
          eq(follows.targetId, targetId),
        ),
      );
  return { following: active };
}
export async function followStats(
  targetType: FollowTargetType,
  targetId: string,
  userId?: string,
) {
  const [stats] = await getDb()
    .select({
      count: sql<number>`count(*)::int`,
      following: sql<boolean>`coalesce(bool_or(${follows.followerUserId}=${userId ?? ""}),false)`,
    })
    .from(follows)
    .where(
      and(eq(follows.targetType, targetType), eq(follows.targetId, targetId)),
    );
  return stats;
}
export function saveReview(userId: string, input: CreateReviewInput) {
  return getDb().transaction(async (tx) => {
    const project = await publicProject(input.projectId, tx);
    const [member] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, input.projectId), memberCondition(userId)));
    ensure(!member, 403, "参加中の作品にはレビューできません。");
    const [review] = await tx
      .insert(reviews)
      .values({ id: crypto.randomUUID(), authorUserId: userId, ...input })
      .onConflictDoUpdate({
        target: [reviews.projectId, reviews.authorUserId],
        set: { rating: input.rating, body: input.body, updatedAt: new Date() },
      })
      .returning();
    await notify(
      tx,
      [project.ownerUserId],
      userId,
      "comment",
      "作品にレビューが届きました。",
      "/projects/" + project.id + "?tab=reviews",
    );
    return review;
  });
}
export function projectReviews(projectId: string, page = 1) {
  return getDb()
    .select({
      id: reviews.id,
      rating: reviews.rating,
      body: reviews.body,
      updatedAt: reviews.updatedAt,
      name: users.displayName,
      authorId: users.id,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.authorUserId))
    .where(eq(reviews.projectId, projectId))
    .orderBy(desc(reviews.updatedAt), reviews.id)
    .limit(20)
    .offset((page - 1) * 20);
}
