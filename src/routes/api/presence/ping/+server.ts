import { action } from "$lib/server/community/api";
import { presence } from "$lib/server/community/activity";

export const POST = action(({ userId }) => presence(userId));
