<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import { when } from "$lib/shared/dates";
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
</script>

<div class="max-w-4xl mx-auto space-y-5">
  <h1 class="text-2xl font-bold">メッセージ</h1>
  <section class="panel">
    <h2 class="section-title">会話を始める</h2>
    <p class="muted mb-3">個人メッセージは相手のプロフィールから送れます。</p>
    {#if data.projects.length}
      <ApiForm
        endpoint="/api/messages/conversations"
        payload={{ type: "project" }}
        label="作品の会話を開く"
        destination={(r) => "/messages/" + r.id}
      >
        <select aria-label="参加中の作品" class="field w-full" name="projectId" required>
          <option value="">参加中の作品を選択</option>
          {#each data.projects as project}<option value={project.id}>{project.title}</option>{/each}
        </select>
      </ApiForm>
    {/if}
  </section>
  <section class="panel">
    <h2 class="section-title">会話一覧</h2>
    {#each data.threads as thread}
      <a href="/messages/{thread.id}" class="block py-4 border-t border-gray-100 hover:bg-gray-50">
        <div class="row">
          <span class="muted">{thread.type === "direct" ? "個人" : "作品"}</span>
          <strong class="grow">{thread.title}</strong>
          {#if thread.unread}<span class="chip">未読 {thread.unread}件</span>{/if}
          <span class="muted">{when(thread.updatedAt)}</span>
        </div>
        <p class="muted truncate mt-1">{thread.lastMessage ?? "メッセージはまだありません。"}</p>
      </a>
    {:else}<p class="muted">まだ会話はありません。</p>{/each}
  </section>
</div>
