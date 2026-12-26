import { z } from "zod";

const origin = "https://ticketcraft.jp";
const eventsUrl = origin + "/api/events?organizerSlug=techguide";
const eventSchema = z.object({
  id: z.string().regex(/^[\w-]+$/),
  title: z.string().trim().min(1),
  eventDate: z.iso.datetime({ offset: true }),
  venueName: z.string().trim().nullable(),
  heroImageUrl: z.string().nullish().catch(null),
  status: z.enum(["active", "closed"]),
});

function eventImageUrl(value: string | null | undefined) {
  const url = value && URL.parse(value);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port
  )
    return null;
  const site = url.origin === origin;
  if (site && url.pathname.startsWith("/images/")) return url.href;
  const blob = url.hostname.endsWith(".public.blob.vercel-storage.com");
  return (site || blob) && url.pathname.startsWith("/event-hero-images/")
    ? url.href
    : null;
}

async function fetchEvents() {
  const response = await fetch(eventsUrl, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("TicketCraft event list unavailable");
  const { events } = z
    .object({ events: z.array(z.unknown()) })
    .parse(await response.json());

  // 主催・共同主催の絞り込みはAPIが行う。organizerSlugは代表主催者のみを表す。
  const entries = events.flatMap((raw) => {
    const result = eventSchema.safeParse(raw);
    if (!result.success) return [];
    const { id, title, eventDate, venueName, status } = result.data;
    return [
      {
        title,
        startAt: new Date(eventDate),
        href: `${origin}/events/${id}`,
        venueName,
        heroImageUrl: eventImageUrl(result.data.heroImageUrl),
        closed: status === "closed",
      },
    ];
  });
  return { entries, unavailable: entries.length !== events.length };
}

// 公開情報だけを短時間共有する。開催時刻の判定はキャッシュの外で毎回行う。
let cache:
  | { until: number; result: ReturnType<typeof fetchEvents> }
  | undefined;

export function ticketcraftEvents() {
  const now = Date.now();
  if (!cache || cache.until <= now) {
    cache = {
      until: now + 60_000,
      result: fetchEvents().catch(() => {
        cache = undefined;
        return { entries: [], unavailable: true };
      }),
    };
  }
  return cache.result;
}
