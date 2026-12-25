<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import EventForm from "$lib/components/events/EventForm.svelte";
  import ApiForm from "$lib/components/shared/ApiForm.svelte";
  import { when } from "$lib/shared/dates";
  const names = {
    projects: "全作品",
    published: "公開作品",
    progress: "進捗",
    questions: "相談",
    solved: "解決・ベスト回答",
    direct: "個人DM",
    active: "作品会話（30日）",
    yen: "受領額（円）",
    posts: "投稿",
    updates: "更新",
    support: "受領確定",
    messages: "メッセージ",
    queued: "メール待機",
    failed: "メール失敗",
  };
</script>

<div class="space-y-6">
  <h1 class="text-2xl font-bold">運営管理</h1>
  <dl class="panel grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
    {#each Object.entries(data.metrics) as [key, count]}
      <div>
        <dt class="muted">{names[key as keyof typeof names]}</dt>
        <dd class="text-2xl font-bold mt-1">{count.toLocaleString("ja-JP")}</dd>
      </div>
    {/each}
    <div>
      <dt class="muted">相談解決率</dt>
      <dd class="text-2xl font-bold mt-1">
        {data.metrics.questions
          ? Math.round((data.metrics.solved * 100) / data.metrics.questions) + "%"
          : "—"}
      </dd>
    </div>
  </dl>
  <div class="grid gap-6 lg:grid-cols-2 items-start">
    <section class="panel space-y-4">
      <h2 class="section-title">イベント管理</h2>
      <details>
        <summary class="link cursor-pointer mb-3">新規イベントを作成</summary><EventForm />
      </details>
      {#each data.events as item (item.id)}
        <details class="border-t border-gray-100 pt-3">
          <summary class="cursor-pointer mb-3"
            ><span class="chip mr-2">{item.status === "published" ? "公開" : "下書き"}</span
            >{item.title}<span class="block muted mt-2"
              >{when(item.startAt)} 〜 {when(item.endAt)}</span
            ></summary
          >
          <EventForm {item} />
        </details>
      {:else}<p class="muted">登録されたイベントはありません。</p>{/each}
    </section>
    <section class="panel">
      <h2 class="section-title">告知を配信</h2>
      <ApiForm
        endpoint="/api/admin/announcements"
        reset
        label="告知を配信"
        confirmText="選択した対象に告知を掲載し、通知を配信しますか？"
        transform={(f) => ({
          ...f,
          targetType: f.eventId === "all" ? "all" : "event",
          eventId: f.eventId === "all" ? undefined : f.eventId,
        })}
      >
        <label
          >配信先
          <select class="field w-full" name="eventId" required>
            <option value="" disabled selected>対象を選択してください</option>
            <option value="all">全体</option>
            {#each data.events.filter((e) => e.status === "published") as event}<option
                value={event.id}>{event.title}</option
              >{/each}
          </select>
        </label>
        <p class="muted">イベント向けは対象ルームに掲載し、公開作品の参加メンバーに通知します。</p>
        <label
          >告知タイトル<input class="field w-full" name="title" required maxlength="120" /></label
        >
        <label
          >告知本文<textarea class="field w-full" name="body" rows="4" required maxlength="5000"
          ></textarea></label
        >
      </ApiForm>
      <h3 class="font-bold mt-6">配信履歴</h3>
      {#each data.notices as item}
        <article class="mt-3 border-t border-gray-100 pt-3">
          <p class="muted">
            {when(item.publishedAt)} · {item.targetType === "all"
              ? "全体"
              : (data.events.find((e) => e.id === item.eventId)?.title ?? "終了したイベント")}
          </p>
          <h4 class="font-semibold">{item.title}</h4>
          <p class="whitespace-pre-wrap">{item.body}</p>
        </article>
      {:else}<p class="muted">告知はまだありません。</p>{/each}
    </section>
  </div>
</div>
