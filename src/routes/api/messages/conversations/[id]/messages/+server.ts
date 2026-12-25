import { read, write } from "$lib/server/community/api";
import {
  listMessagesForConversation,
  sendMessage,
} from "$lib/server/repositories/conversations";
import { sendMessageInputSchema } from "$lib/shared/domain";

export const GET = read(({ userId, id, query }) =>
  listMessagesForConversation(userId, id, query.get("cursor")),
);
export const POST = write(sendMessageInputSchema, ({ userId, id }, data) =>
  sendMessage(userId, id, data.body),
);
