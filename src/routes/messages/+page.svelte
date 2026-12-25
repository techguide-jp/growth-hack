<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import { when } from "$lib/shared/dates";
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  import { ChevronRight, MessageSquare, MessagesSquare, UserRound } from "lucide-svelte";
</script>

<svelte:head><title>メッセージ | Growth Hack</title></svelte:head>

<div class="max-w-4xl mx-auto space-y-5">
  <div class="row justify-between">
    <h1 class="text-2xl font-bold">メッセージ</h1>
    <a class="link inline-flex items-center gap-1 text-sm min-h-11" href="#new-thread">
      <MessageSquare size={16} />会話を始める
    </a>
  </div>
  <section class="panel" aria-labelledby="threads">
    <h2 id="threads" class="section-title">会話一覧</h2>
    {#each data.threads as thread (thread.id)}
      <a href="/messages/{thread.id}" class="flex items-center gap-3 py-4 border-t border-gray-100 hover:bg-gray-50">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-700">
          {#if thread.type === "direct"}<UserRound size={20} />{:else}<MessagesSquare size={20} />{/if}
        </span>
        <div class="flex-1 min-w-0">
          <div class="row text-xs text-gray-600">
            <span>{thread.type === "direct" ? "個人" : "作品"}</span>
            <span class="whitespace-nowrap">{when(thread.updatedAt)}</span>
          </div>
          <div class="row my-1">
            <strong class="break-words">{thread.title}</strong>
            {#if thread.unread}<span class="chip">未読 {thread.unread}件</span>{/if}
          </div>
          <p class="muted truncate">{thread.lastMessage ?? "メッセージはまだありません。"}</p>
        </div>
        <ChevronRight size={18} class="shrink-0 text-gray-500" />
      </a>
    {:else}<p class="muted">まだ会話はありません。</p>{/each}
  </section>
  <section class="panel scroll-mt-20" id="new-thread" tabindex="-1">
    <h2 class="section-title">会話を始める</h2>
    <p class="muted">個人メッセージは相手のプロフィールから送れます。</p>
    <a class="link mt-1 inline-flex min-h-10 items-center gap-1 text-sm" href="/timeline">
      タイムラインで相手を探す <ChevronRight size={16} />
    </a>
    {#if data.projects.length}
      <h3 class="mt-3 mb-2 border-t border-gray-100 pt-4 font-semibold">作品メンバーとの会話</h3>
      <ApiForm
        secondary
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
</div>
