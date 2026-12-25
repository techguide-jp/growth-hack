import { write } from "$lib/server/community/api";
import { readConversation } from "$lib/server/repositories/conversations";
import { z } from "zod";

export const POST = write(
  z.object({ messageId: z.string().min(1).optional() }),
  ({ userId, id }, data) => readConversation(userId, id, data.messageId),
);
