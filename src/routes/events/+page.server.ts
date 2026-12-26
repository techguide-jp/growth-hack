import type { PageServerLoad } from "./$types";
import { loadEventSchedule } from "$lib/server/community/event-schedule";
import { notices } from "$lib/server/community/events";
export const load: PageServerLoad = async () => {
  const [{ schedule }, announcements] = await Promise.all([
    loadEventSchedule(),
    notices(),
  ]);
  return { schedule, notices: announcements };
};
