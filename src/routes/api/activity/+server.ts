import { read } from "$lib/server/community/api";
import { ensure } from "$lib/server/community/access";
import { activity } from "$lib/server/community/activity";

export const GET = read(({ userId, query }) => {
  const scope = query.get("scope") ?? "global";
  ensure(
    scope === "following" || scope === "global",
    400,
    "範囲を確認してください。",
  );
  ensure(scope !== "following" || userId, 401, "ログインしてください。");
  return activity(userId, scope === "following", query.get("cursor"));
}, "public");
