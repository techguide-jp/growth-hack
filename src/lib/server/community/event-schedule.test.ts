import { afterEach, beforeEach, expect, it, vi } from "vitest";

const room = {
  id: "spring",
  title: "開催中のルーム",
  startAt: new Date("2026-12-10T00:00:00Z"),
  endAt: new Date("2027-01-01T00:00:00Z"),
  description: "作品募集中",
};
const hosted = {
  id: "hosted",
  title: "開発会",
  eventDate: "2027-01-10T11:00:00Z",
  status: "active",
  venueName: null,
  organizerSlug: "techguide",
  publicUrl: "https://example.com/untrusted",
};
vi.mock("$lib/server/repositories/discovery", () => ({
  listPublishedEvents: async () => [
    room,
    { ...room, id: "old", endAt: new Date("2026-12-15T00:00:00Z") },
  ],
}));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-26T09:59:59+09:00"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("主催と共同主催を開始順に並べ、キャッシュ中も開始した回だけを除く", async () => {
  const api = vi.fn(async () =>
    Response.json({
      events: [
        hosted,
        {
          ...hosted,
          organizerSlug: "partner",
          id: "joint",
          eventDate: "2026-12-26T10:00:00+09:00",
        },
        {
          ...hosted,
          organizerSlug: null,
          id: "full",
          status: "closed",
          eventDate: "2026-12-26T20:00:00+09:00",
        },
        { ...hosted, id: "past", eventDate: "2026-12-26T09:00:00+09:00" },
      ],
    }),
  );
  vi.stubGlobal("fetch", api);
  const { loadEventSchedule } = await import("./event-schedule");
  const { schedule, rooms } = await loadEventSchedule();
  expect(api).toHaveBeenCalledWith(
    "https://ticketcraft.jp/api/events?organizerSlug=techguide",
    expect.anything(),
  );
  expect(rooms.map((r) => r.id)).toEqual(["spring", "old"]);
  expect(schedule.unavailable).toBe(false);
  expect(schedule.items.map((e) => e.href)).toEqual([
    "/events/spring",
    "https://ticketcraft.jp/events/joint",
    "https://ticketcraft.jp/events/full",
    "https://ticketcraft.jp/events/hosted",
  ]);
  expect(schedule.items[2]).toMatchObject({ closed: true });
  vi.advanceTimersByTime(1000);
  expect((await loadEventSchedule()).schedule.items).toHaveLength(3);
  expect(api).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(60_000);
  await loadEventSchedule();
  expect(api).toHaveBeenCalledTimes(2);
});

it("TicketCraftの画像だけを使い、未設定や不正な画像URLで予定を除外しない", async () => {
  const local = "https://ticketcraft.jp/images/event.webp";
  const uploaded =
    "https://example.public.blob.vercel-storage.com/event-hero-images/joint/banner.webp";
  const images = [
    local,
    uploaded,
    null,
    undefined,
    42,
    "broken",
    "https://ticketcraft.jp.example.com/images/event.webp",
    "https://ticketcraft.jp/api/events",
    "https://example.public.blob.vercel-storage.com/participant-photos/1.webp",
    "http://ticketcraft.jp/images/event.webp",
    "https://user:pass@ticketcraft.jp/images/event.webp",
  ];
  vi.stubGlobal("fetch", async () =>
    Response.json({
      events: images.map((heroImageUrl, i) => ({
        ...hosted,
        id: `event-${i}`,
        heroImageUrl,
      })),
    }),
  );
  const { loadEventSchedule } = await import("./event-schedule");
  const { schedule } = await loadEventSchedule();
  expect(schedule.unavailable).toBe(false);
  expect(
    schedule.items.flatMap((item) =>
      "heroImageUrl" in item ? [item.heroImageUrl] : [],
    ),
  ).toEqual([local, uploaded, ...Array(images.length - 2).fill(null)]);
});

it("不正データや公開対象外の回を除いて正常な予定を残す", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({
      events: [
        hosted,
        { ...hosted, id: "../bad" },
        { ...hosted, status: "draft" },
        { ...hosted, eventDate: "invalid" },
      ],
    }),
  );
  const { loadEventSchedule } = await import("./event-schedule");
  const { schedule } = await loadEventSchedule();
  expect(schedule.unavailable).toBe(true);
  expect(schedule.items.map((item) => item.title)).toEqual([
    room.title,
    hosted.title,
  ]);
});

it("取得失敗時もルームを保持し、次のリクエストで再取得する", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ events: null }))
      .mockResolvedValueOnce(Response.json({ events: [] })),
  );
  const { loadEventSchedule } = await import("./event-schedule");
  for (const unavailable of [true, true, true, false]) {
    const { schedule } = await loadEventSchedule();
    expect(schedule.unavailable).toBe(unavailable);
    expect(schedule.items.map((e) => e.title)).toEqual([room.title]);
  }
});
