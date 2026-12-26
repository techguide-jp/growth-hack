<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import { when } from "$lib/shared/dates";
  import { focusLabels } from "$lib/shared/focus";
  import ProjectCard from "$lib/components/projects/ProjectCard.svelte";
  import TimelinePostCard from "$lib/components/timeline/TimelinePostCard.svelte";
  import ActivityGraph from "$lib/components/shared/ActivityGraph.svelte";
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  import Follow from "$lib/components/shared/Follow.svelte";
  import UserAvatar from "$lib/components/shared/UserAvatar.svelte";
  let own = $derived(data.me?.id === data.profile.id);
</script>

<div class="grid gap-6 lg:grid-cols-3 items-start">
  <aside class="space-y-5 min-w-0">
    <section class="panel space-y-4">
      <UserAvatar userId={data.profile.id} name={data.profile.name} src={data.profile.avatarUrl} size={64} />
      <h1 class="text-2xl font-bold">{data.profile.name}</h1>
      {#if data.profile.email}<p class="muted">{data.profile.email}（本人のみ）</p>{/if}
      {#if data.profile.bio}<p class="whitespace-pre-wrap">{data.profile.bio}</p>{/if}
      {#if data.profile.website}<a
          class="link block"
          href={data.profile.website}
          rel="noopener noreferrer"
          target="_blank">{data.profile.website}</a
        >{/if}
      <div class="row">
        {#each data.focusModes as mode}<span class="chip">{focusLabels[mode]}</span>{/each}
      </div>
      {#if data.presence}
        <p class="muted">最終アクティブ　{when(data.presence.lastSeenAt)}</p>
        {#if data.presence.statusText}<p>{data.presence.statusText}</p>{/if}
        {#if data.presence.projectId}<a
            href="/projects/{data.presence.projectId}"
            class="link block">作業中 · {data.presence.title}</a
          >{/if}
      {/if}
      <Follow
        targetId={data.profile.id}
        targetType="user"
        stats={data.followers}
        canFollow={!own && Boolean(data.me)}
      />
      {#if own}<a class="secondary" href="/settings#profile">プロフィールを編集</a>
      {:else if data.me}
        <ApiForm
          endpoint="/api/messages/conversations"
          label="メッセージを送る"
          payload={{ type: "direct", userId: data.profile.id }}
          destination={(r) => "/messages/" + r.id}
        />
      {:else}<a class="link" href="/login?next=%2Fusers%2F{data.profile.id}">ログインして交流する</a
        >{/if}
      <p class="muted">受領済みの支援　¥{data.totalConfirmedSupport.toLocaleString("ja-JP")}</p>
    </section>
    <ActivityGraph stats={data.stats} />
  </aside>
  <div class="space-y-6 lg:col-span-2 min-w-0">
    <section>
      <h2 class="section-title">プロジェクト（{data.userProjects.length}）</h2>
      <div class="grid sm:grid-cols-2 gap-4">
        {#each data.userProjects as project}<ProjectCard {project} />{:else}<p class="muted">
            作品はまだありません。
          </p>{/each}
      </div>
    </section>
    {#if data.joined.length}<section class="panel">
        <h2 class="section-title">共同開発中</h2>
        {#each data.joined as item}<a class="link block" href="/projects/{item.id}">{item.title}</a
          >{/each}
      </section>{/if}
    <section class="space-y-4">
      <h2 class="section-title">最近の投稿</h2>
      {#each data.recentPosts as post (post.id)}<TimelinePostCard {post} />{:else}<p class="muted">
          投稿はまだありません。
        </p>{/each}
    </section>
  </div>
</div>
