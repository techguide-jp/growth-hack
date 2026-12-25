import { read } from "$lib/server/community/api";
import { projectDirectory } from "$lib/server/repositories/projects";

export const GET = read(
  ({ query, userId }) => projectDirectory(query, userId || undefined),
  "public",
);
