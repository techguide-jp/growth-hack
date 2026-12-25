<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import ActivityGraph from "$lib/components/shared/ActivityGraph.svelte";
  import SupportActions from "$lib/components/projects/SupportActions.svelte";
  import ProjectCard from "$lib/components/projects/ProjectCard.svelte";
  import { focusOrder } from "$lib/shared/focus";
  let pending = $derived(data.records.filter((r) => r.record.status === "awaiting_owner"));
  let focus = $derived(focusOrder(data.preferences));
</script>

<div class="row mb-6">
  <h1 class="text-2xl font-bold grow">ダッシュボード</h1>
  <a class="link mr-2" href="/users/{data.me?.id}">プロフィール</a>
  <a class="primary" href="/projects/new">新規作成</a>
</div>
<div class="grid gap-6 lg:grid-cols-3 items-start">
  <aside class="space-y-5 min-w-0">
    <ActivityGraph stats={data.stats} />
    <section class="panel">
      <h2 class="section-title">未読メッセージ（{data.unreadMessages}）</h2>
      {#each data.threads.filter((t) => t.unread) as thread}
        <a class="link block py-2" href="/messages/{thread.id}"
          >{thread.title} · {thread.unread}件</a
        >
      {:else}<p class="muted">未読はありません。</p>{/each}
      <a class="link block mt-3" href="/messages">会話一覧へ</a>
    </section>
    <section class="panel">
      <h2 class="section-title">未解決の相談</h2>
      {#each data.myUnresolvedQuestions as post}<a
          class="link block py-2"
          href="/timeline/{post.id}">{post.title}</a
        >
      {:else}<p class="muted">未解決の相談はありません。</p>{/each}
      <a href="/timeline" class="link block mt-3">進捗・相談を投稿</a>
    </section>
  </aside>
  <div class="min-w-0 lg:col-span-2 space-y-6">
    {#each focus as section}
      {#if section === "post"}
        <section>
          <h2 class="section-title">自分の作品</h2>
          <div class="grid gap-4 {data.myProjects.length > 1 ? 'sm:grid-cols-2' : ''}">
            {#each data.myProjects as project}<ProjectCard {project} />{:else}<a
                class="panel link"
                href="/projects/new">最初の作品を作成する</a
              >{/each}
          </div>
        </section>
      {:else if section === "support"}
        <section id="support" class="panel scroll-mt-20">
          <h2 class="section-title">支援記録 · 確認待ち {pending.length}件</h2>
          {#each [...pending, ...data.records.filter((r) => r.record.status !== "awaiting_owner")] as item (item.record.id)}
            {@const owner = item.ownerId === data.me?.id}
            <article class="space-y-2 border-t border-gray-100 py-3">
              <div class="row">
                <span class="muted">{owner ? item.name + " さんから" : "送った支援"}</span>
                {#if owner || item.projectStatus === "published"}
                  <a class="link" href="/projects/{item.record.projectId}?tab=support#project-tabs"
                    >{item.title}</a
                  >
                {:else}非公開の作品{/if}
                <strong>¥{item.record.amountJpy.toLocaleString("ja-JP")}</strong>
              </div>
              {#if item.record.externalReference}<p class="muted">
                  取引参照ID　{item.record.externalReference}
                </p>{/if}
              {#if item.record.message}<p>{item.record.message}</p>{/if}
              <SupportActions id={item.record.id} status={item.record.status} {owner} />
            </article>
          {:else}<p class="muted">まだ支援記録はありません。</p>{/each}
        </section>
      {:else if section === "collab"}
        <section class="panel">
          <h2 class="section-title">共同開発中の作品</h2>
          {#each data.joined as item}<a class="link block py-2" href="/projects/{item.id}"
              >{item.title}</a
            >
          {:else}<a class="link" href="/#openings">仲間募集中の作品を探す</a>{/each}
        </section>
      {:else}
        <section class="panel">
          <h2 class="section-title">イベント</h2>
          {#each data.events.slice(0, 4) as item}<a class="link block py-2" href="/events/{item.id}"
              >{item.title}</a
            >{:else}<p class="muted">公開中のイベントはありません。</p>{/each}
        </section>
      {/if}
    {/each}
  </div>
</div>
