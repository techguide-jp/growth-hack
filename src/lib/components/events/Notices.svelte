<script lang="ts">
  import type { notices } from "$lib/server/community/events";
  import { when } from "$lib/shared/dates";
  let { items }: { items: Awaited<ReturnType<typeof notices>> } = $props();
</script>

{#if items.length}
  <section class="panel">
    <h2 class="section-title">運営からのお知らせ</h2>
    {#each items as notice}
      <article id="notice-{notice.id}" class="scroll-mt-20 border-t border-gray-100 py-3 space-y-1">
        <span class="muted"
          >{when(notice.publishedAt)}　{notice.eventId ? "イベント向け" : "全体"}</span
        >
        <h3 class="font-bold">{notice.title}</h3>
        <p class="whitespace-pre-wrap">{notice.body}</p>
      </article>
    {/each}
  </section>
{/if}
