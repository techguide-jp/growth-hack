import { write } from "$lib/server/community/api";
import { saveEvent } from "$lib/server/community/events";
import { createEventInputSchema } from "$lib/shared/domain";

export const POST = write(
  createEventInputSchema,
  ({ userId }, data) => saveEvent(userId, data),
  "admin",
);
