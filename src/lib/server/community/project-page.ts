import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import { comments, updates, reviews, reactions } from "$lib/server/db/schema";
import {
  listCommentsForTarget,
  buildReactionSummary,
} from "../repositories/timeline";
import { projectEventChoices } from "../repositories/discovery";
import { followStats, projectReviews } from "./social";
import { supportPanel } from "./support";
import { activityStats } from "./activity";
import { collaboration } from "./collaboration";
import { pageForUpdate, projectUpdates, roadmap } from "./roadmap";
import { pageNumber } from "./api";

async function updateViews(projectId: string, page: number, userId?: string) {
  const rows = await projectUpdates(projectId, page);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const db = getDb();
  const [feedback, notes] = await Promise.all([
    db
      .select()
      .from(reactions)
      .where(
        and(
          eq(reactions.targetType, "update"),
          inArray(reactions.targetId, ids),
        ),
      ),
    db
      .select({ id: comments.targetId })
      .from(comments)
      .where(
        and(eq(comments.targetType, "update"), inArray(comments.targetId, ids)),
      ),
  ]);
  return rows.map((row) => ({
    ...row,
    reactions: buildReactionSummary(
      feedback.filter((r) => r.targetId === row.id),
      userId,
    ),
    commentCount: notes.filter((c) => c.id === row.id).length,
  }));
}

export async function projectPage(
  projectId: string,
  userId: string | undefined,
  owner: boolean,
  params: URLSearchParams,
) {
  const db = getDb(),
    requested = params.get("tab") ?? "",
    updateId = requested === "updates" ? params.get("updateId") : null;
  const page = updateId
    ? await pageForUpdate(projectId, updateId)
    : pageNumber(params);
  const tab = [
    "comments",
    "updates",
    "reviews",
    "support",
    "help",
    "roadmap",
    "chat",
  ].includes(requested)
    ? requested
    : "overview";
  const [
    events,
    stats,
    followers,
    team,
    goals,
    panel,
    projectComments,
    changes,
    ratings,
    myReview,
    updateCount,
    reviewCount,
    commentCount,
  ] = await Promise.all([
    projectEventChoices(projectId),
    tab === "overview" ? activityStats({ projectId }) : null,
    followStats("project", projectId, userId),
    collaboration(projectId, userId, owner),
    tab === "roadmap" ? roadmap(projectId, userId) : [],
    tab === "support" ? supportPanel(projectId, userId) : null,
    tab === "comments"
      ? listCommentsForTarget("project", projectId, userId)
      : [],
    tab === "updates" ? updateViews(projectId, page, userId) : [],
    tab === "reviews" ? projectReviews(projectId, page) : [],
    tab === "reviews" && userId
      ? db
          .select({ rating: reviews.rating, body: reviews.body })
          .from(reviews)
          .where(
            and(
              eq(reviews.projectId, projectId),
              eq(reviews.authorUserId, userId),
            ),
          )
          .limit(1)
      : [],
    db.$count(updates, eq(updates.projectId, projectId)),
    db.$count(reviews, eq(reviews.projectId, projectId)),
    db.$count(
      comments,
      and(eq(comments.targetType, "project"), eq(comments.targetId, projectId)),
    ),
  ]);
  return {
    events,
    stats,
    followers,
    team,
    goals,
    panel,
    projectComments,
    changes,
    ratings,
    myReview: myReview[0] ?? null,
    counts: {
      updates: updateCount,
      reviews: reviewCount,
      comments: commentCount,
    },
    page,
    tab,
  };
}
