<script lang="ts">
  import ProjectCard from "$lib/components/projects/ProjectCard.svelte";
  import type { PageProps } from "./$types";
  import { Filter, Plus } from "lucide-svelte";

  let { data }: PageProps = $props();
  function link(changes: Record<string, string>) {
    const params = new URLSearchParams({
      q: data.query,
      tag: data.tag,
      eventId: data.eventId,
      sort: data.sort,
      ...changes,
    });
    return "/projects?" + params;
  }
</script>

<svelte:head><title>プロジェクトを探す | Growth Hach</title></svelte:head>
<div class="row mb-5">
  <h1 class="grow text-2xl font-bold">プロジェクトを探す</h1>
  <a href="/projects/new" class="primary"><Plus size={16} />新規作成</a>
</div>
{#key [data.query, data.tag, data.sort, data.eventId].join("|")}
  <form class="panel mb-6 space-y-3" method="GET">
    <div class="row max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto]">
      <input
        name="q"
        type="search"
        aria-label="キーワード"
        class="field max-sm:col-span-2 min-w-0 flex-1"
        value={data.query}
        placeholder="作品名や説明を検索"
      />
      <select
        class="field max-sm:flex-1"
        name="sort"
        aria-label="並び順"
        onchange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {#each Object.entries( { updated_desc: "更新順", new_desc: "新着順", support_desc: "支援額順", cheer_desc: "応援順", review_desc: "レビュー数順" }, ) as [value, label]}
          <option {value} selected={value === data.sort}>{label}</option>
        {/each}
      </select>
      <button class="primary">検索</button>
    </div>
    <details open={Boolean(data.tag || data.eventId)}>
      <summary class="cursor-pointer text-sm font-semibold text-indigo-700"
        ><Filter class="inline" size={15} /> 絞り込み</summary
      >
      <div class="row my-3">
        <label class="min-w-0 flex-1"
          >タグ<input
            class="field w-full"
            name="tag"
            maxlength="40"
            value={data.tag}
            placeholder="タグ名"
          /></label
        >
        <label class="min-w-0 flex-1"
          >イベント
          <select name="eventId" class="field w-full">
            <option value="">すべて</option>
            {#each data.events as event}<option
                value={event.id}
                selected={event.id === data.eventId}>{event.title}</option
              >{/each}
          </select>
        </label>
      </div>
      <div class="row mb-3">
        {#each data.tags as tag}<a
            class="chip"
            aria-current={tag.name === data.tag ? "true" : undefined}
            href={link({ tag: tag.name })}>#{tag.name} ({tag.count})</a
          >{/each}
      </div>
      <div class="row">
        <button class="secondary">条件を適用</button><a href="/projects" class="link"
          >条件をクリア</a
        >
      </div>
    </details>
  </form>
{/key}
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  {#each data.projects as project (project.id)}
    <ProjectCard {project} />
  {:else}
    <p class="panel col-span-full text-center">
      条件に合う作品がありません。<a class="link" href="/projects">すべて表示</a>
    </p>
  {/each}
</div>
<nav aria-label="ページ" class="row mt-6 justify-center">
  {#if data.page > 1}<a class="secondary" href={link({ page: String(data.page - 1) })}>前へ</a>{/if}
  {#if data.hasNext}<a class="secondary" href={link({ page: String(data.page + 1) })}>次へ</a>{/if}
</nav>
