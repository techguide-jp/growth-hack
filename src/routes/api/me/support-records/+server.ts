import { read } from "$lib/server/community/api";
import { mySupport } from "$lib/server/community/support";

export const GET = read(({ userId, query }) =>
  mySupport(userId, query.get("type")),
);
