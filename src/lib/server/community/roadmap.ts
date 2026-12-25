import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "$lib/server/db";
import {
  projects,
  goals,
  goalCheers,
  timelinePosts,
  updates,
  users,
} from "$lib/server/db/schema";
import {
  ensure,
  memberCondition,
  publicProject,
  requireContributor,
} from "./access";
import { notify } from "./notifications";

const title = z.string().trim().min(1, "タイトルを入力してください。").max(120);
export const goalInput = z.object({
  title,
  description: z.string().trim().max(2000).optional(),
  dueDate: z.iso.date().optional(),
});
export const updateInput = z.object({
  title,
  body: z.string().trim().min(1, "本文を入力してください。").max(10000),
});
export async function createGoal(
  userId: string,
  projectId: string,
  input: z.infer<typeof goalInput>,
) {
  await requireContributor(projectId, userId);
  const [created] = await getDb()
    .insert(goals)
    .values({ id: crypto.randomUUID(), projectId, ...input })
    .returning();
  return created;
}
export function roadmap(projectId: string, userId?: string) {
  const db = getDb();
  return db
    .select({
      id: goals.id,
      title: goals.title,
      description: goals.description,
      dueDate: goals.dueDate,
      completedAt: goals.completedAt,
      status: sql<
        "open" | "completed"
      >`case when ${goals.completedAt} is null then 'open' else 'completed' end`,
      count: db.$count(goalCheers, eq(goalCheers.goalId, goals.id)),
      cheered: sql<boolean>`exists(select 1 from ${goalCheers} where ${goalCheers.goalId}=${goals.id} and ${goalCheers.userId}=${userId ?? ""})`,
    })
    .from(goals)
    .where(eq(goals.projectId, projectId))
    .orderBy(goals.createdAt, goals.id);
}
export function cheer(userId: string, goalId: string) {
  return getDb().transaction(async (tx) => {
    const [goal] = await tx
      .select()
      .from(goals)
      .where(eq(goals.id, goalId))
      .for("update");
    ensure(goal, 404, "ゴールが見つかりません。");
    await publicProject(goal.projectId, tx);
    ensure(!goal.completedAt, 409, "達成済みのゴールです。");
    const [member] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, goal.projectId), memberCondition(userId)));
    ensure(!member, 403, "ほかの人のゴールを応援できます。");
    await tx
      .insert(goalCheers)
      .values({ goalId, userId })
      .onConflictDoNothing();
  });
}

export function completeGoal(userId: string, id: string) {
  return getDb().transaction(async (tx) => {
    const [goal] = await tx
      .select()
      .from(goals)
      .where(eq(goals.id, id))
      .for("update");
    ensure(goal, 404, "ゴールが見つかりません。");
    const project = await requireContributor(goal.projectId, userId, tx);
    const now = new Date();
    const [row] = await tx
      .update(goals)
      .set({ completedAt: now })
      .where(and(eq(goals.id, id), isNull(goals.completedAt)))
      .returning();
    ensure(row, 409, "達成済みのゴールです。");
    const postId = "goal-" + id;
    await tx.insert(timelinePosts).values({
      id: postId,
      authorUserId: userId,
      type: "goal_completed",
      projectId: project.id,
      title: "「" + goal.title + "」を達成しました！",
      body: goal.description || "ゴールを達成しました。",
      createdAt: now,
    });
    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, project.id));
    const supporters = await tx
      .select()
      .from(goalCheers)
      .where(eq(goalCheers.goalId, id));
    await notify(
      tx,
      supporters.map((r) => r.userId),
      userId,
      "reaction",
      "応援したゴールが達成されました！",
      "/timeline/" + postId,
    );
    return row;
  });
}
export function publishUpdate(
  userId: string,
  projectId: string,
  input: z.infer<typeof updateInput>,
) {
  return getDb().transaction(async (tx) => {
    await requireContributor(projectId, userId, tx);
    const now = new Date(),
      id = crypto.randomUUID();
    const [update] = await tx
      .insert(updates)
      .values({
        id,
        projectId,
        ...input,
        authorUserId: userId,
        publishedAt: now,
      })
      .returning();
    await tx.insert(timelinePosts).values({
      id: "update-" + id,
      authorUserId: userId,
      projectId,
      type: "project_update",
      ...input,
      createdAt: now,
    });
    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, projectId));
    return update;
  });
}
const updatePageSize = 20;
const updateOrder = [desc(updates.publishedAt), asc(updates.id)];

// 通知から開く時点の並び順でページを求める。公開日時が同じ場合も一覧と同じ順序にする。
export async function pageForUpdate(projectId: string, updateId: string) {
  const db = getDb();
  const ranked = db
    .select({
      id: updates.id,
      position:
        sql<number>`row_number() over (order by ${sql.join(updateOrder, sql`, `)})`
          .mapWith(Number)
          .as("position"),
    })
    .from(updates)
    .where(eq(updates.projectId, projectId))
    .as("ranked");
  const [target] = await db
    .select({ position: ranked.position })
    .from(ranked)
    .where(eq(ranked.id, updateId));
  return target ? Math.ceil(target.position / updatePageSize) : 1;
}

export function projectUpdates(projectId: string, page = 1) {
  return getDb()
    .select({
      id: updates.id,
      title: updates.title,
      body: updates.body,
      publishedAt: updates.publishedAt,
      author: users.displayName,
      authorId: users.id,
    })
    .from(updates)
    .innerJoin(users, eq(users.id, updates.authorUserId))
    .where(eq(updates.projectId, projectId))
    .orderBy(...updateOrder)
    .limit(updatePageSize)
    .offset((page - 1) * updatePageSize);
}
