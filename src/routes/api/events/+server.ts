import { read } from "$lib/server/community/api";
import { listPublishedEvents } from "$lib/server/repositories/discovery";

export const GET = read(() => listPublishedEvents(), "public");
