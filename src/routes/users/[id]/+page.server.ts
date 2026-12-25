import { error } from "@sveltejs/kit";
import { followStats } from "$lib/server/community/social";
import { currentPresence, activityStats } from "$lib/server/community/activity";
import { listProjectChoices } from "$lib/server/repositories/discovery";
import { and, eq, inArray } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { getUserPreferencesState } from "$lib/server/account-settings";
import { getDb } from "$lib/server/db";
import { supportRecords, users } from "$lib/server/db/schema";
import { listProjects } from "$lib/server/repositories/projects";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";

export const load: PageServerLoad = async (event) => {
  event.depends(TIMELINE_INVALIDATION_KEY);

  const userId = event.params.id;
  const isOwnProfile = event.locals.user?.id === userId;
  const db = getDb();
  const [profileRecord] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.displayName,
      bio: users.bio,
      website: users.website,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!profileRecord) {
    throw error(404, "ユーザーが見つかりません。");
  }

  const [preferences, userProjects, recentPosts] = await Promise.all([
    getUserPreferencesState(userId),
    listProjects({
      ownerUserId: userId,
      statuses: isOwnProfile ? undefined : ["published"],
    }),
    listTimelinePosts({
      authorUserId: userId,
      viewerUserId: event.locals.user?.id,
      limit: 5,
    }),
  ]);

  const projectIds = userProjects.map((project) => project.id);
  const confirmedSupportRows =
    projectIds.length > 0
      ? await db
          .select({
            amountJpy: supportRecords.amountJpy,
          })
          .from(supportRecords)
          .where(
            and(
              inArray(supportRecords.projectId, projectIds),
              eq(supportRecords.status, "confirmed"),
            ),
          )
      : [];

  const totalConfirmedSupport = confirmedSupportRows.reduce(
    (sum, record) => sum + record.amountJpy,
    0,
  );

  return {
    followers: await followStats("user", userId, event.locals.user?.id),
    stats: await activityStats({ userId }),
    presence: await currentPresence(userId),
    joined: (await listProjectChoices(userId)).filter(
      (p) => !userProjects.some((m) => m.id === p.id),
    ),
    profile: {
      ...profileRecord,
      email: isOwnProfile ? profileRecord.email : null,
    },
    userProjects,
    recentPosts,
    focusModes: preferences.focusModes,
    totalConfirmedSupport,
  };
};
