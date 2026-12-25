import { read, write } from "$lib/server/community/api";
import {
  listUserConversations,
  openConversation,
} from "$lib/server/repositories/conversations";
import { createConversationInputSchema } from "$lib/shared/domain";

export const GET = read(({ userId }) => listUserConversations(userId));
export const POST = write(createConversationInputSchema, ({ userId }, data) =>
  openConversation(userId, data),
);
