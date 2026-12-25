<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { page } from "$app/state";
    import { sessionUser } from "$lib/stores/session";
    import type { UserTimelinePostType } from "$lib/shared/domain";
    import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";
    import { Rocket, HelpCircle, Trophy } from "lucide-svelte";
    import clsx from "clsx";

    type TimelineComposerProject = {
        id: string;
        title: string;
    };

    interface Props {
        projects?: TimelineComposerProject[];
        events?: TimelineComposerProject[];
        initialEvent?: string;
        initialProject?: string;
        invalidateKey?: string;
        compact?: boolean;
    }

    let {
        projects = [],
        events = [],
        initialEvent = "",
        initialProject = "",
        invalidateKey = TIMELINE_INVALIDATION_KEY,
        compact = false,
    }: Props = $props();

    let type: UserTimelinePostType = $state("progress");
    let body = $state("");
    let title = $state("");
    let meta = $state({ situation: "", problem: "", tried: "", environment: "" });
    let selectedProjectId = $state((() => initialProject)());
    let selectedEventId = $state((() => initialEvent)());
    let errorMessage = $state("");
    let isSubmitting = $state(false);
    let posted = $state(false);

    let loginHref = $derived(
        `/login?next=${encodeURIComponent(`${page.url.pathname}${page.url.search}`)}`,
    );

    const TYPES = [
        {
            id: "progress",
            label: "進捗",
            icon: Rocket,
            color: "text-green-800 bg-green-50",
        },
        {
            id: "question",
            label: "相談",
            icon: HelpCircle,
            color: "text-orange-800 bg-orange-50",
        },
        {
            id: "showcase",
            label: "見せびらかし",
            icon: Trophy,
            color: "text-yellow-800 bg-yellow-50",
        },
    ] as const;

    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault();

        if (!$sessionUser || isSubmitting) {
            return;
        }

        errorMessage = "";
        posted = false;
        isSubmitting = true;
        let saved = false;

        try {
            const response = await fetch("/api/timeline", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    type,
                    title: type !== "progress" ? title : undefined,
                    body,
                    eventId: selectedEventId || undefined,
                    projectId: selectedProjectId || undefined,
                    questionMeta: type === "question" ? { ...meta } : undefined,
                }),
            });

            const payload = (await response.json().catch(() => null)) as { message?: string } | null;

            if (!response.ok) {
                errorMessage = payload?.message ?? "投稿の保存に失敗しました。";
                return;
            }

            saved = true;
            body = "";
            title = "";
            meta = { situation: "", problem: "", tried: "", environment: "" };
            selectedProjectId = initialProject;
            selectedEventId = initialEvent;
            await invalidate(invalidateKey);
            posted = true;
        } catch {
            errorMessage = saved
                ? "投稿を保存しました。再読み込みすると最新の内容を確認できます。"
                : "通信できませんでした。入力を残したまま再試行できます。";
        } finally {
            isSubmitting = false;
        }
    }
</script>

<div class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" class:mb-6={!compact}>
    <div class="flex gap-2 mb-4">
        {#each TYPES as t}
            <button
                class={clsx(
                    "flex-1 flex items-center justify-center gap-1 sm:gap-2 min-h-11 rounded-lg border text-xs sm:text-sm font-semibold transition-colors",
                    type === t.id
                        ? `${t.color} border-current ring-1 ring-inset`
                        : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50",
                )}
                aria-pressed={type === t.id}
                disabled={isSubmitting}
                onclick={() => {
                    type = t.id;
                    errorMessage = "";
                    posted = false;
                }}
            >
                <t.icon class="w-4 h-4 max-[360px]:hidden" />
                {t.label}
            </button>
        {/each}
    </div>

    {#if page.data.me}
        <form method="post" onsubmit={handleSubmit} oninput={() => (posted = false)} aria-busy={isSubmitting}>
          <fieldset class="min-w-0 space-y-3" disabled={isSubmitting || !$sessionUser}>
            {#if projects.length > 0 || events.length}
              <div class="flex flex-col gap-2 sm:flex-row">
                {#if projects.length > 0}
                    <select
                        aria-label="関連するプロジェクト"
                        bind:value={selectedProjectId}
                        class="field min-w-0 w-full"
                    >
                        <option value="">作品を選択（任意）</option>
                        {#each projects as project}
                            <option value={project.id}>{project.title}</option>
                        {/each}
                    </select>
                {/if}
                {#if events.length}
                    <select class="field min-w-0 w-full" aria-label="関連するイベント" bind:value={selectedEventId}>
                        <option value="">イベントを選択（任意）</option>
                        {#each events as event}<option value={event.id}>{event.title}</option>{/each}
                    </select>
                {/if}
              </div>
            {/if}

            {#if type === "progress"}
                <textarea
                    bind:value={body}
                    aria-label="進捗本文"
                    placeholder="今日進めたことや、次にやりたいことを共有しましょう"
                    rows={compact ? 2 : 3}
                    class="field block w-full resize-y"
                ></textarea>
            {:else if type === "showcase"}
                <input
                    type="text"
                    bind:value={title}
                    aria-label="成果のタイトル"
                    placeholder="何ができた？（例: ログイン機能を実装しました！）"
                    class="block w-full rounded-md border p-3 border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm font-bold"
                />
                <textarea
                    bind:value={body}
                    aria-label="成果の本文"
                    placeholder="アピールポイント、URL、スクショの場所など..."
                    rows="3"
                    class="block w-full rounded-md border p-3 border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                ></textarea>
            {:else if type === "question"}
                <input
                    type="text"
                    bind:value={title}
                    aria-label="相談タイトル"
                    placeholder="困りごとを一言で（例: Vercelへのデプロイが失敗する）"
                    class="block w-full rounded-md border p-3 border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm font-bold"
                />

                <div class="grid grid-cols-1 gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
                    <div>
                        <label
                            for="question-situation"
                            class="block text-xs font-semibold text-orange-800 mb-1">状況</label
                        >
                        <textarea
                            id="question-situation"
                            bind:value={meta.situation}
                            rows="2"
                            class="w-full text-sm rounded border border-orange-200 p-2 bg-white"
                            placeholder="何をしようとしてどうなったか"></textarea>
                    </div>
                    <div>
                        <label
                            for="question-problem"
                            class="block text-xs font-semibold text-orange-800 mb-1"
                            >困りごと（エラー文など）</label
                        >
                        <textarea
                            id="question-problem"
                            bind:value={meta.problem}
                            rows="2"
                            class="w-full text-sm rounded border border-orange-200 p-2 bg-white"
                            placeholder="具体的なエラーメッセージや現象"></textarea>
                    </div>
                    <div>
                        <label
                            for="question-tried"
                            class="block text-xs font-semibold text-orange-800 mb-1">試したこと</label
                        >
                        <textarea
                            id="question-tried"
                            bind:value={meta.tried}
                            rows="1"
                            class="w-full text-sm rounded border border-orange-200 p-2 bg-white"
                            placeholder="検索して試した解決策など"></textarea>
                    </div>
                    <div>
                        <label for="env-input" class="block text-xs font-semibold text-orange-800 mb-1"
                            >環境</label
                        >
                        <input
                            id="env-input"
                            type="text"
                            bind:value={meta.environment}
                            class="w-full text-sm rounded border border-orange-200 p-2 bg-white"
                            placeholder="OS, 言語バージョン, FWなど"
                        />
                    </div>
                </div>

                <textarea
                    bind:value={body}
                    aria-label="相談本文"
                    placeholder="相談内容を入力してください（必須）"
                    rows="2"
                    class="block w-full rounded-md border p-3 border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                ></textarea>
            {/if}

            {#if errorMessage}
                <p role="alert" class="text-sm text-rose-700">{errorMessage}</p>
            {/if}

            <div class="flex items-center justify-end gap-3">
                {#if posted}<span class="text-sm text-emerald-800" role="status">投稿しました。</span>{/if}
                <button
                    type="submit"
                    disabled={isSubmitting}
                    class="primary min-w-24"
                >
                    {isSubmitting ? "送信中..." : "投稿する"}
                </button>
            </div>
          </fieldset>
        </form>
    {:else}
        <div class="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
            <p class="text-sm text-gray-600">投稿や相談をするにはログインが必要です。</p>
            <a
                href={loginHref}
                class="mt-4 inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
                ログインして投稿する
            </a>
        </div>
    {/if}
</div>
