import { read } from "$lib/server/community/api";
import { notices } from "$lib/server/community/events";

export const GET = read(({ query }) => notices(query.get("eventId")), "public");
