<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  import { when } from "$lib/shared/dates";
</script>

<div class="max-w-3xl mx-auto space-y-5">
  <div class="row">
    <h1 class="text-2xl font-bold grow">通知</h1>
    <a class="link mr-3" href="/settings" data-sveltekit-preload-data="tap">通知設定</a>
    {#if data.unreadNotifications}<ApiForm
        endpoint="/api/notifications/read"
        label="すべて既読にする"
        secondary
      />
    {:else}
      <span class="muted" role="status">未読はありません</span>
    {/if}
  </div>
  <div class="panel divide-y divide-gray-100">
    {#each data.items as item (item.id)}
      <article class="row py-4">
        <div class="grow">
          <p class="muted mb-1">
            {#if !item.readAt}<strong class="text-indigo-700 mr-2">未読</strong>{/if}{when(
              item.createdAt,
            )}
          </p>
          <a
            href={item.href}
            class="hover:underline {item.readAt ? 'text-gray-600' : 'text-gray-900 font-semibold'}"
            >{item.text}</a
          >
        </div>
        {#if !item.readAt}<ApiForm
            label="既読にする"
            endpoint="/api/notifications/{item.id}/read"
            secondary
          />{/if}
      </article>
    {:else}<p class="muted">まだ通知はありません。</p>{/each}
  </div>
  <nav class="row" aria-label="通知ページ">
    {#if data.page > 1}<a class="secondary" href="?page={data.page - 1}">前へ</a>{/if}
    {#if data.hasNext}<a class="secondary" href="?page={data.page + 1}">次へ</a>{/if}
  </nav>
</div>
