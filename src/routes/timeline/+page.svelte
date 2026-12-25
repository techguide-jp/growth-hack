<script lang="ts">
  import TimelineComposer from "$lib/components/timeline/TimelineComposer.svelte";
  import TimelinePostCard from "$lib/components/timeline/TimelinePostCard.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<div class="flex gap-8">
  <div class="flex-1 min-w-0 max-w-2xl">
    <div class="mb-6 row justify-between">
      <h1 class="text-2xl font-bold">タイムライン</h1>

      <div class="flex bg-gray-100 p-1 rounded-lg">
        <a
          href="/timeline?scope=global"
          class={`px-3 py-1 text-sm font-medium rounded ${
            data.scope === "global" ? "bg-white shadow" : "text-gray-500"
          }`}
        >
          全体
        </a>
        <a
          href="/timeline?scope=following"
          class={`px-3 py-1 text-sm font-medium rounded ${
            data.scope === "following" ? "bg-white shadow" : "text-gray-500"
          }`}
        >
          フォロー中
        </a>
      </div>
    </div>

    <div class="row mb-5">
      {#each ["event", "project"] as scope}
        <form class="row min-w-0 flex-1" method="GET">
          <input type="hidden" name="scope" value={scope} />
          <select
            name="id"
            class="field min-w-0 w-full"
            aria-label={scope === "event" ? "イベント別" : "作品別"}
            onchange={(e) => e.currentTarget.form?.requestSubmit()}
          >
            <option value="">{scope === "event" ? "イベント別" : "作品別"}</option>
            {#each scope === "event" ? data.events : data.projects as choice}
              <option
                value={choice.id}
                selected={scope === data.scope && choice.id === data.scopeId}>{choice.title}</option
              >
            {/each}
          </select>
        </form>
      {/each}
    </div>
    {#key data.scope + (data.scopeId ?? "")}
      <TimelineComposer
        projects={data.myProjects}
        events={data.events}
        initialEvent={data.scope === "event"
          ? data.events.find((e) => e.id === data.scopeId)?.id
          : undefined}
        initialProject={data.scope === "project"
          ? data.myProjects.find((p) => p.id === data.scopeId)?.id
          : undefined}
      />
    {/key}

    {#if data.needsChoice}<p class="panel">表示する対象を選んでください。</p>
    {:else if data.scope === "following" && !data.canViewFollowing}
      <div
        class="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center"
      >
        <p class="text-sm text-gray-600">フォロー中フィードを見るにはログインが必要です。</p>
        <a
          href="/login?next=%2Ftimeline%3Fscope%3Dfollowing"
          class="mt-4 inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          ログインする
        </a>
      </div>
    {:else if data.posts.length > 0}
      {#each data.posts as post (post.id)}
        <TimelinePostCard {post} />
      {/each}
    {:else if data.scope === "following"}
      <div
        class="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center text-gray-500"
      >
        まだフォロー中の投稿がありません。
      </div>
    {:else}
      <div
        class="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center text-gray-500"
      >
        投稿がありません。最初の投稿をしてみましょう！
      </div>
    {/if}
    {#if data.next}<a href={data.next} class="secondary">以前の投稿を見る</a>{/if}
  </div>
  <aside class="hidden lg:block w-72">
    <div class="panel space-y-3">
      <h2 class="section-title">イベント</h2>
      {#each data.events.slice(0, 5) as event}
        <a class="link block" href="/events/{event.id}">{event.title}</a>
      {:else}<p class="muted">公開中のイベントはありません。</p>{/each}
      <a href="/events" class="muted block hover:underline">イベント一覧へ</a>
    </div>
  </aside>
</div>
