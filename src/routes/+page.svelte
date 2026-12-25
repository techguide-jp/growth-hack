<script lang="ts">
  import { focusOrder, focusLabels } from "$lib/shared/focus";
  import { TIMELINE_POST_LABELS } from "$lib/shared/timeline";
  import Notices from "$lib/components/events/Notices.svelte";
  import { when } from "$lib/shared/dates";
  import ProjectCard from "$lib/components/projects/ProjectCard.svelte";
  import TimelinePostCard from "$lib/components/timeline/TimelinePostCard.svelte";
  import type { PageProps } from "./$types";
  import { Rocket, Search } from "lucide-svelte";
  let { data }: PageProps = $props();
  let focus = $derived(focusOrder(data.preferences));
  const links = { post: "/timeline", support: "/projects", collab: "#openings", event: "/events" };
  const labels = {
    post: "進捗を投稿する",
    support: "作品を応援する",
    collab: "仲間を探す",
    event: "イベントに参加する",
  };
</script>

<div class="space-y-12">
  <section
    class="text-center py-10 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl text-white shadow-xl"
  >
    <h1 class="text-3xl md:text-5xl font-extrabold mb-4">継続開発を、もっと楽しく。</h1>
    <p class="text-lg md:text-xl opacity-90 mb-8 max-w-2xl mx-auto">
      Growth Hachは、ハッカソン作品の開発をみんなで応援しあうコミュニティです。
      <br />進捗を投稿して、仲間を見つけよう。
    </p>
    <div class="flex flex-col sm:flex-row justify-center gap-4">
      <a
        href={links[focus[0]]}
        class="inline-flex items-center justify-center px-8 py-3 bg-white text-indigo-600 rounded-full font-bold text-lg hover:bg-gray-100 transition shadow-lg"
      >
        <Rocket class="w-5 h-5 mr-2" />
        {labels[focus[0]]}
      </a>
      <a
        href="/projects"
        class="inline-flex items-center justify-center px-8 py-3 bg-indigo-500/30 text-white border border-white/30 rounded-full font-bold text-lg hover:bg-indigo-500/50 transition"
      >
        <Search class="w-5 h-5 mr-2" />
        作品を探す
      </a>
    </div>
  </section>

  <Notices items={data.notices} />
  {#if data.preferences}
    <div class="row">
      {#each data.preferences.focusModes as mode}<a class="chip" href={links[mode]}
          >{focusLabels[mode]}</a
        >{/each}
      <a class="link ml-auto" href="/settings">フォーカスを変更</a>
    </div>
  {/if}
  <div class="grid gap-8 lg:grid-cols-3 items-start">
    <div class="space-y-8 min-w-0 lg:col-span-2">
      {#each focus as section}
        {#if section === "post"}
          <section class="space-y-4">
            <div class="row justify-between">
              <h2 class="font-bold text-xl">タイムライン</h2>
              <a class="link" href="/timeline">もっと見る →</a>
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
            {#each data.events as event}<a class="link block py-2" href="/events/{event.id}"
                >{event.title}　<span class="muted">{when(event.startAt)}</span></a
              >
            {:else}<p class="muted">公開中のイベントはありません。</p>{/each}
          </section>
        {/if}
      {/each}
    </div>
    <aside class="panel">
      <h2 class="section-title">最近の動き</h2>
      {#each data.activity.items as item}
        <a class="block border-t border-gray-100 py-3" href="/timeline/{item.id}">
          <p class="muted">{item.author.displayName} · {TIMELINE_POST_LABELS[item.type]}</p>
          <p class="line-clamp-2 mt-1 link">{item.title}</p>
          <span class="text-xs text-gray-600">{when(item.createdAt)}</span>
        </a>
      {:else}<p class="muted">まだ活動がありません。</p>{/each}
    </aside>
  </div>
</div>
