import type { PageServerLoad } from "./$types";
import { error } from "@sveltejs/kit";
import { requireOnboarded } from "$lib/server/auth/guards";
import {
  listUserConversations,
  listMessagesForConversation,
} from "$lib/server/repositories/conversations";
export const load: PageServerLoad = async (event) => {
  const user = requireOnboarded(event);
  const [thread] = await listUserConversations(user.id, event.params.id);
  if (!thread) throw error(403, "会話の参加者のみ閲覧できます。");
  const cursor = event.url.searchParams.get("cursor");
  return {
    thread,
    cursor,
    ...(await listMessagesForConversation(user.id, thread.id, cursor)),
  };
};
