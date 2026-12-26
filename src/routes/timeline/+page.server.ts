import type { PageServerLoad } from "./$types";
import { listProjectChoices } from "$lib/server/repositories/discovery";
import { loadEventSchedule } from "$lib/server/community/event-schedule";
import { listTimelinePosts } from "$lib/server/repositories/timeline";
import {
  parseTimelineScope,
  TIMELINE_INVALIDATION_KEY,
} from "$lib/shared/timeline";

export const load: PageServerLoad = async ({ depends, url, locals }) => {
  depends(TIMELINE_INVALIDATION_KEY);
  const scope = parseTimelineScope(url.searchParams.get("scope"));
  const scopeId = url.searchParams.get("id");
  const cursor = url.searchParams.get("cursor");
  const needsChoice = (scope === "event" || scope === "project") && !scopeId;
  const [rows, myProjects, { rooms, schedule }, projects] = await Promise.all([
    needsChoice || (scope === "following" && !locals.user)
      ? []
      : listTimelinePosts({
          scope,
          scopeId,
          cursor,
          viewerUserId: locals.user?.id,
          limit: 21,
        }),
    locals.user ? listProjectChoices(locals.user.id) : [],
    loadEventSchedule(),
    listProjectChoices(),
  ]);
  const next = new URLSearchParams(url.searchParams);
  if (rows.length > 20) next.set("cursor", rows[19].id);
  return {
    scope,
    scopeId,
    myProjects,
    events: rooms.map(({ id, title }) => ({ id, title })),
    schedule,
    projects,
    posts: rows.slice(0, 20),
    canViewFollowing: Boolean(locals.user),
    next: rows.length > 20 ? "/timeline?" + next : null,
    needsChoice,
  };
};
