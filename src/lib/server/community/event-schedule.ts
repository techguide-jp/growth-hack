import { listPublishedEvents } from "$lib/server/repositories/discovery";
import { ticketcraftEvents } from "$lib/server/ticketcraft";

export async function loadEventSchedule() {
  const [rooms, ticketcraft] = await Promise.all([
    listPublishedEvents(),
    ticketcraftEvents(),
  ]);
  const now = Date.now();
  // ルームは終了まで掲載する。TicketCraftには終了日時がないため開始で掲載を終える。
  const items = [
    ...rooms
      .filter((room) => room.endAt.getTime() > now)
      .map((room) => ({
        ...room,
        href: "/events/" + encodeURIComponent(room.id),
      })),
    ...ticketcraft.entries.filter((event) => event.startAt.getTime() > now),
  ].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  return {
    rooms,
    schedule: { items, unavailable: ticketcraft.unavailable },
  };
}

export type EventSchedule = Awaited<
  ReturnType<typeof loadEventSchedule>
>["schedule"];
