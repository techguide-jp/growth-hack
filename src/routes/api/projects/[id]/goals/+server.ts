import { read, write } from "$lib/server/community/api";
import { roadmap, createGoal, goalInput } from "$lib/server/community/roadmap";
import { publicProject } from "$lib/server/community/access";

export const GET = read(async ({ id, userId }) => {
  await publicProject(id);
  return roadmap(id, userId);
}, "public");
export const POST = write(goalInput, ({ userId, id }, data) =>
  createGoal(userId, id, data),
);
