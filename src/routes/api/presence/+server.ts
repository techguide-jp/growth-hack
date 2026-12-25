import { write } from "$lib/server/community/api";
import { presence, presenceInput } from "$lib/server/community/activity";

export const PUT = write(presenceInput, ({ userId }, data) =>
  presence(userId, data),
);
