import { write } from "$lib/server/community/api";
import { setFollow } from "$lib/server/community/social";
import { toggleFollowInputSchema } from "$lib/shared/domain";

export const POST = write(toggleFollowInputSchema, ({ userId }, data) =>
  setFollow(userId, data.targetType, data.targetId, true),
);
export const DELETE = write(toggleFollowInputSchema, ({ userId }, data) =>
  setFollow(userId, data.targetType, data.targetId, false),
);
