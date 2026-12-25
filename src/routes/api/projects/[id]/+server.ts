import { read } from "$lib/server/community/api";
import { getProjectViewById } from "$lib/server/repositories/projects";
import { ensure } from "$lib/server/community/access";

export const GET = read(async ({ id }) => {
  const project = await getProjectViewById(id);
  ensure(
    project?.status === "published",
    404,
    "公開中の作品が見つかりません。",
  );
  return project;
}, "public");
