import { write } from "$lib/server/community/api";
import { changeOpening } from "$lib/server/community/collaboration";
import { updateHelpWantedInputSchema } from "$lib/shared/domain";

export const PATCH = write(
  updateHelpWantedInputSchema,
  ({ userId, id }, data) => changeOpening(userId, id, data),
);
