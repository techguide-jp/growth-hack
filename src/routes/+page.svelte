<script lang="ts">
  import { focusOrder, focusLabels } from "$lib/shared/focus";
  import { TIMELINE_POST_LABELS } from "$lib/shared/timeline";
  import Notices from "$lib/components/events/Notices.svelte";
  import { when } from "$lib/shared/dates";
  import ProjectCard from "$lib/components/projects/ProjectCard.svelte";
  import TimelinePostCard from "$lib/components/timeline/TimelinePostCard.svelte";
  import TimelineComposer from "$lib/components/timeline/TimelineComposer.svelte";
  import type { PageProps } from "./$types";
  import { Rocket, Search, SlidersHorizontal, ArrowRight, Activity, Megaphone, ChevronDown } from "lucide-svelte";
  let { data }: PageProps = $props();
  let focus = $derived(focusOrder(data.preferences));
  let member = $derived(data.me && data.isOnboarded);
  const links = { post: "/timeline", support: "/projects", collab: "#openings", event: "/events" };
  const labels = {
    post: "進捗を投稿する",
    support: "作品を応援する",
    collab: "仲間を探す",
    event: "イベントに参加する",
  };
</script>

<div class="space-y-6">
  {#if member}
    <div class="row">
      <h1 class="grow text-2xl font-bold">ホーム</h1>
      <a class="link inline-flex items-center gap-1.5 text-sm" href="/settings#focus">
        <SlidersHorizontal size={16} />フォーカスを変更
      </a>
    </div>
  {:else}
    <section
      class="text-center py-7 sm:py-9 px-4 bg-gradient-to-r from-indigo-700 to-purple-700 rounded-2xl text-white"
    >
      <h1 class="text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight mb-3">
        <span class="inline-block">継続開発を、</span><span class="inline-block">もっと楽しく。</span>
      </h1>
      <p class="text-base md:text-lg mb-5">
        <span class="inline-block">ハッカソンで生まれた作品を、</span><span class="inline-block">仲間と一緒に育てよう。</span>
      </p>
      <div class="flex flex-col sm:flex-row justify-center gap-3">
        <a
          href={links[focus[0]]}
          class="inline-flex items-center justify-center px-6 py-3 bg-white text-indigo-700 rounded-full font-bold hover:bg-gray-100"
        >
          <Rocket class="w-5 h-5 mr-2" />
          {labels[focus[0]]}
        </a>
        <a
          href="/projects"
          class="inline-flex items-center justify-center px-6 py-3 text-white border border-white/70 rounded-full font-bold hover:bg-white/10"
        >
          <Search class="w-5 h-5 mr-2" />
          作品を探す
        </a>
      </div>
    </section>
  {/if}
  <div class="grid gap-6 lg:grid-cols-3 items-start">
    <div class="space-y-6 min-w-0 lg:col-span-2">
      {#if member}
        <section id="post" class="scroll-mt-20" aria-label="投稿を作成" tabindex="-1">
          <TimelineComposer projects={data.myProjects} events={data.events} compact />
        </section>
      {/if}
      {#if data.notices.length}
        <details class="group">
          <summary class="flex cursor-pointer list-none items-center gap-2 rounded-lg bg-indigo-50 px-3 py-3 text-sm text-indigo-900">
            <Megaphone size={18} class="shrink-0" />
            <span class="shrink-0 font-semibold">お知らせ {data.notices.length}件</span>
            <span class="grow truncate">{data.notices[0].title}</span>
            <ChevronDown size={16} class="shrink-0 group-open:rotate-180" />
          </summary>
          <Notices items={data.notices} />
        </details>
      {/if}
      {#each focus as section}
        {#if section === "post"}
          <section class="space-y-4">
            <div class="row justify-between">
              <h2 class="font-bold text-xl">タイムライン</h2>
              <a class="link inline-flex items-center gap-1 text-sm" href="/timeline">もっと見る <ArrowRight size={16} /></a>
            </div>
            {#each data.recentPosts as post (post.id)}<TimelinePostCard {post} />{:else}<p
                class="panel muted"
              >
                まだ投稿がありません。
              </p>{/each}
          </section>
        {:else if section === "support"}
          <section>
            <div class="row justify-between mb-4">
              <h2 class="font-bold text-xl">最近更新された作品</h2>
              <a class="link" href="/projects">一覧へ →</a>
            </div>
            <div class="grid sm:grid-cols-2 gap-4">
              {#each data.recentProjects as project}<ProjectCard {project} />{:else}<p
                  class="panel muted"
                >
                  公開作品がありません。
                </p>{/each}
            </div>
          </section>
        {:else if section === "collab"}
          <section id="openings" class="panel scroll-mt-20">
            <h2 class="section-title">仲間募集中</h2>
            {#each data.openings as item}
              <a
                class="block border-t border-gray-100 py-3"
                href="/projects/{item.projectId}?tab=help#project-tabs"
              >
                <strong class="link">{item.title}</strong>
                <p class="muted">{item.project}　{item.skills.join(" / ")}</p>
              </a>
            {:else}<p class="muted">現在募集中の作品はありません。</p>{/each}
          </section>
        {:else}
          <section class="panel">
            <h2 class="section-title">イベント</h2>
            {#each data.events.slice(0, 4) as event}<a class="link block py-2" href="/events/{event.id}"
                >{event.title}　<span class="muted">{when(event.startAt)}</span></a
              >
            {:else}<p class="muted">公開中のイベントはありません。</p>{/each}
          </section>
        {/if}
      {/each}
    </div>
    <aside class="space-y-5 min-w-0">
      {#if member && data.preferences?.focusModes.length}
        <nav class="panel" aria-label="フォーカス">
          <h2 class="section-title">フォーカス</h2>
          <div class="row">
            {#each data.preferences.focusModes as mode}
              <a class="inline-flex min-h-10 items-center gap-1 rounded-lg bg-indigo-50 px-3 text-sm font-medium text-indigo-800 hover:bg-indigo-100"
                href={mode === "post" ? "#post" : links[mode]}
              >
                {focusLabels[mode]}<ArrowRight size={14} />
              </a>
            {/each}
          </div>
        </nav>
      {/if}
      <section class="panel">
        <h2 class="section-title flex items-center gap-2"><Activity size={19} class="text-indigo-600" />最近の動き</h2>
        {#each data.activity.items as item}
          <a class="block border-t border-gray-100 py-3" href="/timeline/{item.id}">
            <p class="muted">{item.author.displayName} · {TIMELINE_POST_LABELS[item.type]}</p>
            <p class="line-clamp-2 mt-1 link">{item.title}</p>
            <span class="text-xs text-gray-600">{when(item.createdAt)}</span>
          </a>
        {:else}<p class="muted">まだ活動がありません。</p>{/each}
      </section>
    </aside>
  </div>
</div>
