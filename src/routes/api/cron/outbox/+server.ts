import { json, type RequestHandler } from "@sveltejs/kit";
import { deliver } from "$lib/server/community/outbox";

export const GET: RequestHandler = async ({ request }) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    return json({ message: "Unauthorized" }, { status: 401 });
  return json(await deliver(100), { headers: { "Cache-Control": "no-store" } });
};
