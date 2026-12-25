import { action } from "$lib/server/community/api";
import { decideSupport } from "$lib/server/community/support";

export const POST = action(({ userId, id }) =>
  decideSupport(userId, id, "cancelled"),
);
