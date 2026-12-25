<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import Notices from "$lib/components/events/Notices.svelte";
  import TimelineComposer from "$lib/components/timeline/TimelineComposer.svelte";
  import TimelinePostCard from "$lib/components/timeline/TimelinePostCard.svelte";
  import { when } from "$lib/shared/dates";
</script>

<div class="space-y-6">
  <section class="panel">
    <a class="link" href="/events">イベント一覧へ</a>
    <h1 class="text-2xl font-bold my-3">{data.event.title}</h1>
    <p class="muted mb-4">{when(data.event.startAt)} 〜 {when(data.event.endAt)}</p>
    <p class="whitespace-pre-wrap">{data.event.description}</p>
  </section>
  <Notices items={data.announcements} />
  <div class="grid gap-6 lg:grid-cols-3 items-start">
    <aside class="panel lg:order-last space-y-3">
      <h2 class="section-title">参加作品</h2>
      {#each data.projects as project}<a class="link block" href="/projects/{project.id}"
          >{project.title}</a
        >
      {:else}<p class="muted">プロジェクトの編集画面でこのイベントを選択できます。</p>{/each}
      <a class="secondary" href="/projects?eventId={data.event.id}">参加作品一覧</a>
    </aside>
    <section class="min-w-0 lg:col-span-2 space-y-4">
      <h2 class="section-title">イベントルーム</h2>
      {#key data.event.id}<TimelineComposer
          projects={data.mine}
          events={[data.event]}
          initialEvent={data.event.id}
        />{/key}
      {#each data.posts as post (post.id)}<TimelinePostCard {post} />{:else}<p class="panel muted">
          投稿はまだありません。
        </p>{/each}
      <a class="link" href="/timeline?scope=event&id={data.event.id}">ルームの全投稿を見る</a>
    </section>
  </div>
</div>
