import type { PageServerLoad } from "./$types";
import { requireAdmin } from "$lib/server/auth/guards";
import { adminData } from "$lib/server/community/events";
export const load: PageServerLoad = (event) =>
  adminData(requireAdmin(event).id);
