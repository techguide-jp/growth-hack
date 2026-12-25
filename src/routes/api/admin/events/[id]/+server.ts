import { write } from "$lib/server/community/api";
import { saveEvent } from "$lib/server/community/events";
import { updateEventInputSchema } from "$lib/shared/domain";

export const PATCH = write(
  updateEventInputSchema,
  ({ id, userId }, data) => saveEvent(userId, data, id),
  "admin",
);
