import { action } from "$lib/server/community/api";
import { markNotification } from "$lib/server/community/notifications";

export const POST = action(({ userId, id }) => markNotification(userId, id));
