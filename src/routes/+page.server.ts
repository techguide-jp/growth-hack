import { notices } from "$lib/server/community/events";
import { activitySummary } from "$lib/server/community/activity";
import { openProjects } from "$lib/server/community/collaboration";
import { listProjectChoices } from "$lib/server/repositories/discovery";
import { loadEventSchedule } from "$lib/server/community/event-schedule";
import type { PageServerLoad } from "./$types";
import { listProjects } from "$lib/server/repositories/projects";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";

export const load: PageServerLoad = async (event) => {
  event.depends(TIMELINE_INVALIDATION_KEY);

  const [
    recentPosts,
    recentProjects,
    myProjects,
    { rooms, schedule },
    openings,
    announcements,
  ] = await Promise.all([
    listTimelinePosts({
      viewerUserId: event.locals.user?.id,
      limit: 5,
    }),
    listProjects({
      statuses: ["published"],
      limit: 4,
    }),
    event.locals.user && event.locals.isOnboarded
      ? listProjectChoices(event.locals.user.id)
      : [],
    loadEventSchedule(),
    openProjects(),
    notices(),
  ]);

  return {
    myProjects,
    events: rooms.map(({ id, title }) => ({ id, title })),
    schedule,
    openings,
    activity: activitySummary(recentPosts, 5),
    notices: announcements.slice(0, 3),
    recentPosts,
    recentProjects,
  };
};
