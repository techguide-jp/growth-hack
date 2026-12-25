import type { PageServerLoad } from "./$types";
import { projectDirectory } from "$lib/server/repositories/projects";
import {
  listPublishedEvents,
  listTags,
} from "$lib/server/repositories/discovery";

export const load: PageServerLoad = async ({ url, locals }) => {
  const [directory, events, tags] = await Promise.all([
    projectDirectory(url.searchParams, locals.user?.id),
    listPublishedEvents(),
    listTags(),
  ]);
  return { ...directory, events, tags };
};
