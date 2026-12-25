import { action } from "$lib/server/community/api";
import { removeSupportLink } from "$lib/server/community/support";

export const DELETE = action(({ userId, id }) => removeSupportLink(userId, id));
