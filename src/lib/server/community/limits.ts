import { sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import { postingLimits } from "$lib/server/db/schema";

export function postingRule(path: string): [string, number] | null {
  if (
    path === "/api/timeline" ||
    /^\/api\/projects\/[^/]+\/updates$/.test(path)
  )
    return ["post", 10];
  if (path === "/api/comments") return ["comment", 20];
  if (
    path === "/api/messages/conversations" ||
    /^\/api\/messages\/conversations\/[^/]+\/messages$/.test(path)
  )
    return ["message", 30];
  if (path === "/api/reactions") return ["reaction", 60];
  if (
    /^\/api\/projects\/[^/]+\/(support-records|reviews|join-requests|goals|help-wanted)$/.test(
      path,
    )
  )
    return ["community", 12];
  return null;
}
export async function allowPosting(
  userId: string,
  category: string,
  limit: number,
  now = Date.now(),
) {
  const windowStart = new Date(Math.floor(now / 60000) * 60000);
  const [row] = await getDb()
    .insert(postingLimits)
    .values({ userId, category, windowStart, hits: 1 })
    .onConflictDoUpdate({
      target: [postingLimits.userId, postingLimits.category],
      set: {
        hits: sql`case when ${postingLimits.windowStart} < excluded.window_start then 1 else ${postingLimits.hits}+1 end`,
        windowStart: sql`greatest(${postingLimits.windowStart},excluded.window_start)`,
      },
    })
    .returning({ hits: postingLimits.hits });
  return row.hits <= limit;
}
