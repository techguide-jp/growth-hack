import { write } from "$lib/server/community/api";
import { createOpening } from "$lib/server/community/collaboration";
import { createHelpWantedInputSchema } from "$lib/shared/domain";

export const POST = write(createHelpWantedInputSchema, ({ userId }, data) =>
  createOpening(userId, data),
);
