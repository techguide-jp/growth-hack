<script lang="ts">
  import { ArrowUpRight, ArrowRight } from "lucide-svelte";
  import type { EventSchedule } from "$lib/server/community/event-schedule";
  import { when } from "$lib/shared/dates";

  let { schedule, limit }: { schedule: EventSchedule; limit?: number } = $props();
  const organizer = "https://ticketcraft.jp/organizers/techguide";
</script>

{#if limit}
  <div class="panel min-w-0">
    <div class="row mb-2 justify-between">
      <h2 class="font-bold text-lg">イベント</h2>
      <a class="link py-2 text-sm" href="/events">イベント一覧へ →</a>
    </div>
    <div class="divide-y divide-gray-100">
      {#each schedule.items.slice(0, limit) as item}
        <a class="block py-3 wrap-anywhere" href={item.href}>
          <time class="muted block" datetime={item.startAt.toISOString()}>{when(item.startAt)}</time>
          <span class="link">{item.title}</span>
          {#if "venueName" in item}
            <span class="muted inline-flex items-center gap-0.5">TicketCraft <ArrowUpRight size={14} /></span>
          {/if}
        </a>
      {/each}
    </div>
    {@render status()}
  </div>
{:else}
  <div class="grid gap-5 sm:grid-cols-2">
    {#each schedule.items as item}
      <a href={item.href} class="panel flex min-w-0 flex-col gap-2 wrap-anywhere hover:border-indigo-500">
        <p class="muted">
          <time datetime={item.startAt.toISOString()}>{when(item.startAt)}</time>
          {#if "endAt" in item}
            〜 {when(item.endAt)}
          {:else if item.closed}
            ・受付終了
          {/if}
        </p>
        <h2 class="text-lg font-bold text-indigo-900">{item.title}</h2>
        {#if "venueName" in item}
          {#if item.venueName}<p class="text-sm text-gray-700">{item.venueName}</p>{/if}
          <span class="link mt-auto flex items-center gap-1 pt-2">TicketCraftで詳細を見る <ArrowUpRight size={16} /></span>
        {:else}
          <p class="line-clamp-3 whitespace-pre-wrap">{item.description}</p>
          <span class="link mt-auto flex items-center gap-1 pt-2">参加作品とルームを見る <ArrowRight size={16} /></span>
        {/if}
      </a>
    {/each}
  </div>
  {@render status()}
{/if}

{#snippet status()}
  {#if schedule.unavailable}
    <p class="muted">一部の開催予定を取得できませんでした。<a class="link" href={organizer}>TicketCraftで確認する</a></p>
  {:else if !schedule.items.length}
    <p class="muted">現在、開催予定のイベントはありません。</p>
  {/if}
{/snippet}
