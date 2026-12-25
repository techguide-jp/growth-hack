import { action } from "$lib/server/community/api";
import { cheer } from "$lib/server/community/roadmap";

export const POST = action(({ userId, id }) => cheer(userId, id));
