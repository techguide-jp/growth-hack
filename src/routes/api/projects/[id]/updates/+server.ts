import { read, write, pageNumber } from "$lib/server/community/api";
import {
  projectUpdates,
  publishUpdate,
  updateInput,
} from "$lib/server/community/roadmap";
import { publicProject } from "$lib/server/community/access";

export const GET = read(async ({ id, query }) => {
  await publicProject(id);
  return projectUpdates(id, pageNumber(query));
}, "public");
export const POST = write(updateInput, ({ userId, id }, data) =>
  publishUpdate(userId, id, data),
);
