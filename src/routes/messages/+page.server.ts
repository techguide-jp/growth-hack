import type { PageServerLoad } from "./$types";
import { requireOnboarded } from "$lib/server/auth/guards";
import { listUserConversations } from "$lib/server/repositories/conversations";
import { listProjectChoices } from "$lib/server/repositories/discovery";
export const load: PageServerLoad = async (event) => {
  const user = requireOnboarded(event);
  return {
    threads: await listUserConversations(user.id),
    projects: await listProjectChoices(user.id),
  };
};
