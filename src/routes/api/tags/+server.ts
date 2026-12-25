import { read } from "$lib/server/community/api";
import { listTags } from "$lib/server/repositories/discovery";

export const GET = read(() => listTags(), "public");
