<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import { when } from "$lib/shared/dates";
  import { invalidateAll } from "$app/navigation";
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  let endpoint = $derived("/api/messages/conversations/" + data.thread.id);
  let readError = $state(false);
  let refreshing = $state(false);
  let refreshError = $state(false);
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    refreshError = false;
    try {
      await invalidateAll();
    } catch {
      refreshError = true;
    } finally {
      refreshing = false;
    }
  }
  let latest = $derived(data.messages.at(-1)?.id);
  $effect(() => {
    if (!data.cursor && latest && data.thread.unread) {
      const controller = new AbortController();
      readError = false;
      fetch(endpoint + "/read", {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: latest }),
      })
        .then((res) => {
          if (res.ok) return invalidateAll();
          readError = true;
        })
        .catch(() => {
          if (!controller.signal.aborted) readError = true;
        });
      return () => controller.abort();
    }
  });
</script>

<svelte:head><title>会話 | Growth Hack</title></svelte:head>

<div class="max-w-3xl mx-auto space-y-4">
  <a class="link" href="/messages">← 会話一覧へ</a>
  <h1 class="text-2xl font-bold">{data.thread.title}</h1>
  <div class="row">
    {#if data.nextCursor}<a class="secondary" href="?cursor={data.nextCursor}">以前のメッセージ</a
      >{/if}
    {#if data.cursor}<a class="link" href="/messages/{data.thread.id}">最新へ</a>
    {:else}<button class="secondary" onclick={refresh} disabled={refreshing} aria-busy={refreshing}
        >{refreshing ? "取得中…" : "最新の会話を取得"}</button
      >
      {#if refreshError}<p role="alert">最新の会話を取得できませんでした。</p>{/if}{/if}
  </div>
  <section class="panel space-y-5" aria-label="会話">
    {#each data.messages as msg (msg.id)}
      {@const mine = msg.senderUserId === data.me?.id}
      <article class="max-w-[86%] w-fit" class:ml-auto={mine}>
        <p class="muted mb-1">
          <a class="link" href="/users/{msg.senderUserId}">{msg.name}</a>
          <span class="inline-block text-xs">{when(msg.createdAt)}</span>
        </p>
        <p
          class="rounded-xl whitespace-pre-wrap p-3 {mine
            ? 'bg-indigo-600 text-white'
            : 'bg-gray-100'}"
        >
          {msg.body}
        </p>
      </article>
    {:else}<p class="muted">最初のメッセージを送ってみましょう。</p>{/each}
  </section>
  {#if readError}<p role="alert">既読にできませんでした。再読み込みしてください。</p>{/if}
  {#if !data.cursor}
    <div class="panel" id="compose">
      {#key data.thread.id}
        <ApiForm endpoint={endpoint + "/messages"} label="送信" reset success="送信しました。">
          <label
            >メッセージ<textarea name="body" rows="3" class="field w-full" required maxlength="5000"
            ></textarea></label
          >
        </ApiForm>
      {/key}
    </div>
  {/if}
</div>
