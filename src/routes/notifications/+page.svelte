<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  import { when } from "$lib/shared/dates";
  import { NOTIFICATION_SETTINGS_PATH } from "$lib/shared/settings";
  import { ArrowRight, Settings, Bell } from "lucide-svelte";
</script>

<svelte:head><title>通知 | Growth Hack</title></svelte:head>

<div class="max-w-3xl mx-auto space-y-5">
  <div class="row">
    <h1 class="text-2xl font-bold grow">通知</h1>
    <a class="link inline-flex min-h-11 items-center gap-1.5 text-sm" href={NOTIFICATION_SETTINGS_PATH} data-sveltekit-preload-data="tap">
      <Settings size={16} />通知設定
    </a>
  </div>
  <div class="row justify-between">
    {#if data.unreadNotifications}
      <span class="text-sm font-semibold text-indigo-700" role="status">未読 {data.unreadNotifications}件</span>
      {#if data.unreadNotifications > 1 || !data.items.some((item) => !item.readAt)}
        <ApiForm
          endpoint="/api/notifications/read"
          label="すべて既読にする"
          secondary
        />
      {/if}
    {:else}
      <span class="muted" role="status">未読はありません</span>
    {/if}
  </div>
  <div class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-200">
    {#each data.items as item (item.id)}
      {@const conversation = item.href.startsWith("/messages/")}
      <article class="relative space-y-3 p-4 sm:p-5" class:bg-indigo-50={!item.readAt}>
        <p class="muted">
          {#if !item.readAt}<strong class="text-indigo-700 mr-2">未読</strong>{/if}{when(item.createdAt)}
        </p>
        <p id="notice-{item.id}" class={item.readAt ? "text-gray-700" : "font-semibold"}>{item.text}</p>
        <div class="row justify-between">
          {#if item.href !== "/notifications"}
            <a
              href={item.href}
              data-sveltekit-preload-data="tap"
              aria-describedby="notice-{item.id}"
              class="after:absolute after:inset-0 {conversation
                ? 'primary'
                : 'link inline-flex items-center gap-1 min-h-10 text-sm'}"
            >
              {conversation ? "会話を開く" : "詳細を見る"}<ArrowRight size={16} />
            </a>
          {/if}
          {#if !item.readAt}
            <div class="relative">
              <ApiForm
                label="既読にする"
                endpoint="/api/notifications/{item.id}/read"
                secondary
              />
            </div>
          {/if}
        </div>
      </article>
    {:else}<p class="muted flex flex-col items-center gap-3 p-8"><Bell size={24} />まだ通知はありません。</p>{/each}
  </div>
  <nav class="row" aria-label="通知ページ">
    {#if data.page > 1}<a class="secondary" href="?page={data.page - 1}">前へ</a>{/if}
    {#if data.hasNext}<a class="secondary" href="?page={data.page + 1}">次へ</a>{/if}
  </nav>
</div>
