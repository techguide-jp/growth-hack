import { notices } from "$lib/server/community/events";
import { activitySummary } from "$lib/server/community/activity";
import { openProjects } from "$lib/server/community/collaboration";
import { listPublishedEvents } from "$lib/server/repositories/discovery";
import type { PageServerLoad } from "./$types";
import { listProjects } from "$lib/server/repositories/projects";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";

export const load: PageServerLoad = async (event) => {
  event.depends(TIMELINE_INVALIDATION_KEY);

  const [recentPosts, recentProjects] = await Promise.all([
    listTimelinePosts({
      viewerUserId: event.locals.user?.id,
      limit: 5,
    }),
    listProjects({
      statuses: ["published"],
      limit: 4,
    }),
  ]);

  return {
    events: (await listPublishedEvents()).slice(0, 4),
    openings: await openProjects(),
    activity: activitySummary(recentPosts, 5),
    notices: (await notices()).slice(0, 3),
    recentPosts,
    recentProjects,
  };
};
