import { write } from "$lib/server/community/api";
import { announce } from "$lib/server/community/events";
import { createAnnouncementInputSchema } from "$lib/shared/domain";

export const POST = write(
  createAnnouncementInputSchema,
  ({ userId }, data) => announce(userId, data),
  "admin",
);
