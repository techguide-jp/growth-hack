import { write } from "$lib/server/community/api";
import { requestJoin } from "$lib/server/community/collaboration";
import { createJoinRequestInputSchema } from "$lib/shared/domain";

export const POST = write(createJoinRequestInputSchema, ({ userId }, data) =>
  requestJoin(userId, data),
);
