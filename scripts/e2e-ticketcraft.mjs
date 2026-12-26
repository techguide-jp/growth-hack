// Vite のテスト用子プロセスだけで公開APIを置き換え、外部通信を発生させない。
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith("https://ticketcraft.jp/"))
    return originalFetch(input, options);
  if (url !== "https://ticketcraft.jp/api/events?organizerSlug=techguide") {
    return new Response(null, { status: 400 });
  }
  const event = {
    status: "active",
    venueName: "オンライン",
    organizerSlug: "partner",
  };
  return Response.json({
    events: [
      {
        ...event,
        id: "future",
        title: "共同主催テスト会",
        heroImageUrl: "https://ticketcraft.jp/images/test-event.webp",
        eventDate: "2099-03-30T02:00:00Z",
      },
      {
        ...event,
        id: "past",
        title: "過去のテスト会",
        eventDate: "2020-03-30T02:00:00Z",
      },
    ],
  });
};
