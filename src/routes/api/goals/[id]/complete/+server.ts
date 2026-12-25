import { action } from "$lib/server/community/api";
import { completeGoal } from "$lib/server/community/roadmap";

export const POST = action(({ userId, id }) => completeGoal(userId, id));
