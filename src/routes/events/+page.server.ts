import type { PageServerLoad } from "./$types";
import { listPublishedEvents } from "$lib/server/repositories/discovery";
import { notices } from "$lib/server/community/events";
export const load: PageServerLoad = async () => ({
  events: await listPublishedEvents(),
  notices: await notices(),
});
