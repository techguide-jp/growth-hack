import { mySupport } from "$lib/server/community/support";
import { activityStats } from "$lib/server/community/activity";
import { listUserConversations } from "$lib/server/repositories/conversations";
import { listProjectChoices } from "$lib/server/repositories/discovery";
import { loadEventSchedule } from "$lib/server/community/event-schedule";
import type { PageServerLoad } from "./$types";
import { requireOnboarded } from "$lib/server/auth/guards";
import { listProjects } from "$lib/server/repositories/projects";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";

export const load: PageServerLoad = async (event) => {
  const user = requireOnboarded(event);
  event.depends(TIMELINE_INVALIDATION_KEY);

  const [myProjects, myUnresolvedQuestions, { schedule }] = await Promise.all([
    listProjects({
      ownerUserId: user.id,
    }),
    listTimelinePosts({
      viewerUserId: user.id,
      authorUserId: user.id,
      types: ["question"],
      statuses: ["open"],
      limit: 10,
    }),
    loadEventSchedule(),
  ]);

  return {
    stats: await activityStats({ userId: user.id }),
    threads: await listUserConversations(user.id),
    records: await mySupport(user.id),
    schedule,
    joined: (await listProjectChoices(user.id)).filter(
      (p) => !myProjects.some((m) => m.id === p.id),
    ),
    myProjects,
    myUnresolvedQuestions,
  };
};
