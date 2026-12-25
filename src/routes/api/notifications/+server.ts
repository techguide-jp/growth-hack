import { read, pageNumber } from "$lib/server/community/api";
import { listNotifications } from "$lib/server/community/notifications";

export const GET = read(({ userId, query }) =>
  listNotifications(userId, pageNumber(query)),
);
