import { read } from "$lib/server/community/api";
import { publishedEvent } from "$lib/server/community/access";

export const GET = read(async ({ id }) => {
  const { title, description, startAt, endAt } = await publishedEvent(id);
  return { id, title, description, startAt, endAt };
}, "public");
