import type { PageServerLoad } from "./$types";
import { requireOnboarded } from "$lib/server/auth/guards";
import { listNotifications } from "$lib/server/community/notifications";
import { pageNumber } from "$lib/server/community/api";
export const load: PageServerLoad = (event) =>
  listNotifications(
    requireOnboarded(event).id,
    pageNumber(event.url.searchParams),
  );
