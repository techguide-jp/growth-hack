import type { PageServerLoad } from "./$types";
import { error } from "@sveltejs/kit";
import {
  listProjectChoices,
  listPublishedEvents,
} from "$lib/server/repositories/discovery";
import { notices } from "$lib/server/community/events";
import { listProjects } from "$lib/server/repositories/projects";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";
export const load: PageServerLoad = async ({ locals, params, depends }) => {
  depends(TIMELINE_INVALIDATION_KEY);
  const event = (await listPublishedEvents()).find((e) => e.id === params.id);
  if (!event) throw error(404, "イベントが見つかりません。");
  const [announcements, posts, projects, mine] = await Promise.all([
    notices(event.id),
    listTimelinePosts({
      scope: "event",
      scopeId: event.id,
      viewerUserId: locals.user?.id,
      limit: 20,
    }),
    listProjects({ eventId: event.id, statuses: ["published"], limit: 6 }),
    locals.user ? listProjectChoices(locals.user.id) : [],
  ]);
  return { event, announcements, posts, projects, mine };
};
