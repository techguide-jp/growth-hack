<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import Notices from "$lib/components/events/Notices.svelte";
  import { when } from "$lib/shared/dates";
</script>

<div class="space-y-6">
  <h1 class="text-2xl font-bold">イベント</h1>
  <Notices items={data.notices} />
  <div class="grid gap-5 sm:grid-cols-2">
    {#each data.events as event}
      <a href="/events/{event.id}" class="panel block hover:border-indigo-500">
        <p class="muted mb-2">{when(event.startAt)} 〜 {when(event.endAt)}</p>
        <h2 class="section-title text-indigo-800">{event.title}</h2>
        <p class="line-clamp-3 whitespace-pre-wrap">{event.description}</p>
        <span class="link block mt-4">参加作品とルームを見る →</span>
      </a>
    {:else}<p class="panel muted">現在公開中のイベントはありません。</p>{/each}
  </div>
</div>
