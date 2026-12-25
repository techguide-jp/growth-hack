<script lang="ts">
  import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";
  import type { projectPage } from "$lib/server/community/project-page";
  import ApiForm from "../shared/ApiForm.svelte";
  import ReactionBar from "../shared/ReactionBar.svelte";
  import CommentSection from "../timeline/CommentSection.svelte";
  import SupportPanel from "./SupportPanel.svelte";
  import Collaboration from "./Collaboration.svelte";
  let {
    data,
    projectId,
    owner,
    userId,
  }: {
    data: Awaited<ReturnType<typeof projectPage>>;
    projectId: string;
    owner: boolean;
    userId?: string;
  } = $props();
  const date = (value: Date) => value.toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
  let member = $derived(data.team.member);
  let review = $derived(data.myReview);
</script>

{#if !userId && data.tab !== "support" && data.tab !== "help"}
  <a class="link inline-block mb-4" href="/login?next=%2Fprojects%2F{projectId}%3Ftab%3D{data.tab}"
    >ログインして参加する</a
  >
{/if}
{#if data.tab === "support" && data.panel}
  <SupportPanel {projectId} {owner} {userId} panel={data.panel} />
{:else if data.tab === "help"}
  <Collaboration {projectId} {owner} {userId} team={data.team} />
{:else if data.tab === "chat"}
  <section class="panel space-y-3">
    <h2 class="section-title">メンバーの会話</h2>
    {#if member}
      <ApiForm
        endpoint="/api/messages/conversations"
        label="作品の会話を開く"
        payload={{ type: "project", projectId }}
        destination={(r) => "/messages/" + r.id}
      />
    {:else}<p>
        オーナーと承認済みの共同開発者が参加できます。<a class="link" href="?tab=help#project-tabs"
          >募集を見る</a
        >
      </p>{/if}
  </section>
{:else if data.tab === "comments"}
  <section class="panel">
    <h2 class="section-title">作品へのコメント</h2>
    <CommentSection
      targetType="project"
      invalidateKey={TIMELINE_INVALIDATION_KEY}
      targetId={projectId}
      comments={data.projectComments}
      commentCount={data.projectComments.length}
      defaultShowAll
      hasFullComments
    />
  </section>
{:else if data.tab === "roadmap"}
  <section class="panel space-y-5">
    <h2 class="section-title">ロードマップ</h2>
    {#each data.goals as goal (goal.id)}
      <article
        class="border-l-4 pl-4 space-y-2 {goal.completedAt
          ? 'border-emerald-500'
          : 'border-indigo-400'}"
      >
        <h3 class="font-bold">{goal.title}</h3>
        {#if goal.description}<p class="whitespace-pre-wrap">{goal.description}</p>{/if}
        <div class="row">
          {#if goal.completedAt}<a href="/timeline/goal-{goal.id}" class="link"
              >{date(goal.completedAt)} 達成 · 投稿へ</a
            >
          {:else}<span class="muted">進行中{goal.dueDate ? "　期限 " + goal.dueDate : ""}</span
            >{/if}
          <span class="chip">応援 {goal.count}人</span>
          {#if userId && !goal.completedAt}
            {#if member}<ApiForm
                endpoint="/api/goals/{goal.id}/complete"
                label="達成を記録"
                confirmText="達成をタイムラインで公開しますか？"
              />
            {:else if goal.cheered}<span class="muted">応援中</span>
            {:else}<ApiForm endpoint="/api/goals/{goal.id}/cheer" label="応援する" />{/if}
          {/if}
        </div>
      </article>
    {:else}<p class="muted">ゴールはまだありません。</p>{/each}
    {#if member}
      <ApiForm
        endpoint="/api/projects/{projectId}/goals"
        label="ゴールを追加"
        reset
        transform={(f) => ({ ...f, dueDate: f.dueDate || undefined })}
      >
        <label>ゴール名<input name="title" class="field w-full" required maxlength="120" /></label>
        <label
          >説明（任意）<textarea name="description" class="field w-full" maxlength="2000"
          ></textarea></label
        >
        <label>期限（任意）<input type="date" class="field block" name="dueDate" /></label>
      </ApiForm>
    {/if}
  </section>
{:else if data.tab === "updates"}
  <section class="space-y-4">
    {#if member}
      <div class="panel">
        <h2 class="section-title">更新を共有</h2>
        <ApiForm endpoint="/api/projects/{projectId}/updates" label="更新を公開" reset>
          <label
            >更新タイトル<input class="field w-full" name="title" maxlength="120" required /></label
          >
          <label
            >更新内容<textarea class="field w-full" name="body" rows="4" maxlength="10000" required
            ></textarea></label
          >
        </ApiForm>
      </div>
    {/if}
    {#each data.changes as item (item.id)}
      <article id="update-{item.id}" class="panel scroll-mt-20 space-y-4">
        <p class="muted">
          <a class="link" href="/users/{item.authorId}">{item.author}</a>　{date(item.publishedAt)}
        </p>
        <h2 class="section-title">{item.title}</h2>
        <p class="whitespace-pre-wrap">{item.body}</p>
        <ReactionBar targetType="update" targetId={item.id} reactions={item.reactions} />
        <CommentSection targetType="update" targetId={item.id} commentCount={item.commentCount} />
      </article>
    {:else}<p class="panel muted">更新はまだありません。</p>{/each}
  </section>
{:else if data.tab === "reviews"}
  <section class="panel space-y-5">
    <h2 class="section-title">レビュー</h2>
    {#if userId && !member}
      <ApiForm
        endpoint="/api/projects/{projectId}/reviews"
        label={review ? "レビューを更新" : "レビューを投稿"}
        transform={(f) => ({ ...f, rating: Number(f.rating) })}
      >
        <label
          >評価
          <select class="field ml-2" name="rating" required>
            <option value="">選択</option>
            {#each [5, 4, 3, 2, 1] as rating}<option
                value={rating}
                selected={review?.rating === rating}>{rating} / 5</option
              >{/each}
          </select>
        </label>
        <label
          >感想<textarea
            class="field w-full"
            name="body"
            value={review?.body ?? ""}
            required
            maxlength="5000"></textarea></label
        >
        <p class="muted">1作品につき1件です。再投稿すると更新されます。</p>
      </ApiForm>
    {/if}
    {#each data.ratings as item (item.id)}
      <article class="space-y-2 border-t border-gray-200 pt-4">
        <div class="row">
          <a class="link" href="/users/{item.authorId}">{item.name}</a><strong
            >★ {item.rating} / 5</strong
          ><span class="muted">{date(item.updatedAt)}</span>
        </div>
        <p class="whitespace-pre-wrap">{item.body}</p>
      </article>
    {:else}<p class="muted">レビューはまだありません。</p>{/each}
  </section>
{/if}
{#if data.tab === "reviews" || data.tab === "updates"}
  <div class="row mt-4">
    {#if data.page > 1}<a class="secondary" href="?tab={data.tab}&page={data.page - 1}#project-tabs"
        >前へ</a
      >{/if}
    {#if data.page * 20 < data.counts[data.tab]}<a
        class="secondary"
        href="?tab={data.tab}&page={data.page + 1}#project-tabs">次へ</a
      >{/if}
  </div>
{/if}
