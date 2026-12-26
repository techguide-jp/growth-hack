<script lang="ts">
  import { afterNavigate, invalidateAll } from "$app/navigation";
  import type { PageProps } from "./$types";
  import { when } from "$lib/shared/dates";
  import { NOTIFICATION_SETTINGS_PATH } from "$lib/shared/settings";
  import { ArrowRight, Settings, Bell, LoaderCircle } from "lucide-svelte";

  let { data }: PageProps = $props();
  let hasUnread = $derived(data.unreadNotifications > 0 || data.items.some((item) => !item.readAt));
  let pending = $state(false);
  let failed = $state(false);

  async function markAllRead() {
    if (document.hidden || !hasUnread || pending) return;
    pending = true;
    try {
      const res = await fetch("/api/notifications/read", { method: "POST", keepalive: true });
      if (!res.ok) {
        failed = true;
        return;
      }
      await invalidateAll();
      failed = false;
    } catch {
      failed = true;
    } finally {
      pending = false;
    }
  }

  // リンクの先読みでは既読にせず、一覧が実際に表示された時に更新する。
  afterNavigate(() => { void markAllRead(); });
</script>

<svelte:head><title>通知 | Growth Hack</title></svelte:head>
<svelte:document onvisibilitychange={() => { if (!failed) void markAllRead(); }} />

<div class="max-w-3xl mx-auto space-y-5">
  <div class="row">
    <h1 class="text-2xl font-bold grow">通知</h1>
    <a class="link inline-flex min-h-11 items-center gap-1.5 text-sm" href={NOTIFICATION_SETTINGS_PATH} data-sveltekit-preload-data="tap">
      <Settings size={16} />通知設定
    </a>
  </div>
  <div class="row justify-between">
    {#if hasUnread && failed}
      {#if !pending}<p class="text-sm text-rose-700" role="alert">通知の既読状態を更新できませんでした。</p>{/if}
      <button
        type="button"
        class="secondary min-h-11 min-w-28"
        disabled={pending}
        aria-busy={pending}
        onclick={markAllRead}
      >
        {#if pending}<LoaderCircle size={16} class="motion-safe:animate-spin" aria-hidden="true" />更新中…{:else}再試行{/if}
      </button>
    {:else if pending}
      <span class="muted" role="status">通知を既読にしています…</span>
    {:else if hasUnread}
      <span class="text-sm font-semibold text-indigo-700" role="status">未読の通知があります</span>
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
        {#if item.href !== "/notifications"}
          <div class="row">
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
          </div>
        {/if}
      </article>
    {:else}<p class="muted flex flex-col items-center gap-3 p-8"><Bell size={24} />まだ通知はありません。</p>{/each}
  </div>
  <nav class="row" aria-label="通知ページ">
    {#if data.page > 1}<a class="secondary" href="?page={data.page - 1}">前へ</a>{/if}
    {#if data.hasNext}<a class="secondary" href="?page={data.page + 1}">次へ</a>{/if}
  </nav>
</div>
