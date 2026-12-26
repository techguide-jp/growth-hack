<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { page } from "$app/state";
    import { sessionUser } from "$lib/stores/session";
    import UserAvatar from "$lib/components/shared/UserAvatar.svelte";
    import type { CommentTargetType } from "$lib/shared/domain";
    import type { TimelineCommentView } from "$lib/shared/timeline";
    import { Send, Star, Check, MessageCircle, LoaderCircle } from "lucide-svelte";
    import clsx from "clsx";
    import { formatDistanceToNow } from "date-fns";
    import { ja } from "date-fns/locale";

    interface Props {
        targetId: string;
        targetType: CommentTargetType;
        comments?: TimelineCommentView[];
        commentCount?: number;
        canSolve?: boolean;
        acceptedCommentId?: string | null;
        defaultShowAll?: boolean;
        hasFullComments?: boolean;
        invalidateKey?: string | null;
    }

    let {
        targetId,
        targetType,
        comments = [],
        commentCount = 0,
        canSolve = false,
        acceptedCommentId = null,
        defaultShowAll = false,
        hasFullComments = false,
        invalidateKey = null
    }: Props = $props();

    let newCommentBody = $state("");
    let showAll = $state((() => defaultShowAll)());
    let hasLoadedAllComments = $state((() => hasFullComments)());
    let localCanSolve = $state((() => canSolve)());
    let localAcceptedCommentId = $state((() => acceptedCommentId)());
    let currentComments = $state((() => comments.map((comment) => ({ ...comment })))());
    let currentCommentCount = $state((() => commentCount)());
    let isSubmitting = $state(false);
    let isLoadingAll = $state(false);
    let isSolving = $state(false);
    let errorMessage = $state("");
    let lastCommentsSignature = $state("");

    function syncAcceptedComment(
        value: TimelineCommentView[],
        nextAcceptedCommentId: string | null,
    ) {
        return value.map((comment) => ({
            ...comment,
            isAccepted: comment.id === nextAcceptedCommentId,
        }));
    }

    function mergeLoadedComments(
        currentValue: TimelineCommentView[],
        incomingValue: TimelineCommentView[],
        nextAcceptedCommentId: string | null,
    ) {
        const mergedById = new Map(
            currentValue.map((comment) => [comment.id, { ...comment }]),
        );

        for (const comment of incomingValue) {
            mergedById.set(comment.id, { ...comment });
        }

        return syncAcceptedComment(
            [...mergedById.values()].sort(
                (left, right) =>
                    new Date(left.createdAt).getTime() -
                    new Date(right.createdAt).getTime(),
            ),
            nextAcceptedCommentId,
        );
    }

    function getCommentSignature(value: TimelineCommentView[]) {
        return value
            .map(
                (comment) =>
                    `${comment.id}:${comment.isAccepted ? "1" : "0"}:${comment.body}`,
            )
            .join("|");
    }

    $effect(() => {
        const nextSignature = [
            commentCount,
            acceptedCommentId ?? "",
            canSolve ? "1" : "0",
            hasFullComments ? "1" : "0",
            getCommentSignature(comments),
        ].join("|");

        if (
            nextSignature !== lastCommentsSignature &&
            !isSubmitting &&
            !isLoadingAll &&
            !isSolving
        ) {
            localAcceptedCommentId = acceptedCommentId;
            localCanSolve = canSolve;
            hasLoadedAllComments = hasLoadedAllComments || hasFullComments;
            showAll = showAll || defaultShowAll || hasFullComments;

            if (hasLoadedAllComments && !hasFullComments) {
                currentComments = mergeLoadedComments(
                    currentComments,
                    comments,
                    acceptedCommentId,
                );
                currentCommentCount = Math.max(commentCount, currentComments.length);
            } else {
                currentComments = syncAcceptedComment(
                    comments.map((comment) => ({ ...comment })),
                    acceptedCommentId,
                );
                currentCommentCount = commentCount;
            }

            lastCommentsSignature = nextSignature;
        }
    });

    let visibleComments = $derived(showAll
        ? currentComments
        : currentComments.slice(-3));
    let hasMore = $derived(currentCommentCount > currentComments.length);
    let loginHref = $derived(`/login?next=${encodeURIComponent(
        `${page.url.pathname}${page.url.search}`,
    )}`);

    async function fetchAllComments() {
        const response = await fetch(
            `/api/comments?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`,
        );
        const payload = (await response.json().catch(() => null)) as
            | { comments?: TimelineCommentView[]; message?: string }
            | null;

        if (!response.ok) {
            throw new Error(
                payload?.message ?? "コメント一覧の取得に失敗しました。",
            );
        }

        currentComments = syncAcceptedComment(
            (payload?.comments ?? []).map((comment) => ({
                ...comment,
            })),
            localAcceptedCommentId,
        );
        currentCommentCount = currentComments.length;
        hasLoadedAllComments = true;
        lastCommentsSignature = [
            currentCommentCount,
            localAcceptedCommentId ?? "",
            localCanSolve ? "1" : "0",
            "1",
            getCommentSignature(currentComments),
        ].join("|");
    }

    async function handleShowAll() {
        if (showAll || isLoadingAll) {
            return;
        }

        errorMessage = "";

        if (!hasLoadedAllComments && hasMore) {
            isLoadingAll = true;

            try {
                await fetchAllComments();
            } catch (error) {
                errorMessage =
                    error instanceof Error
                        ? error.message
                        : "コメント一覧の取得に失敗しました。";
                isLoadingAll = false;
                return;
            }

            isLoadingAll = false;
        }

        showAll = true;
    }

    async function handleAdd() {
        if (!$sessionUser || !newCommentBody.trim() || isSubmitting) {
            return;
        }

        errorMessage = "";
        isSubmitting = true;

        try {
            const response = await fetch("/api/comments", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    targetId,
                    targetType,
                    body: newCommentBody,
                }),
            });

            const payload = (await response.json().catch(() => null)) as
                | { message?: string }
                | null;

            if (!response.ok) {
                errorMessage =
                    payload?.message ?? "コメントの投稿に失敗しました。";
                return;
            }

            newCommentBody = "";
            await fetchAllComments();
            showAll = true;

            if (invalidateKey) {
                await invalidate(invalidateKey);
            }
        } catch (error) {
            errorMessage =
                error instanceof Error
                    ? error.message
                    : "コメントの投稿に失敗しました。";
        } finally {
            isSubmitting = false;
        }
    }

    async function handleSolve(commentId: string) {
        if (!localCanSolve || isSolving) {
            return;
        }

        errorMessage = "";
        isSolving = true;

        try {
            const response = await fetch(`/api/timeline/${targetId}/solve`, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    acceptedCommentId: commentId,
                }),
            });

            const payload = (await response.json().catch(() => null)) as
                | { message?: string }
                | null;

            if (!response.ok) {
                errorMessage =
                    payload?.message ?? "解決済みへの更新に失敗しました。";
                return;
            }

            localAcceptedCommentId = commentId;
            localCanSolve = false;
            currentComments = syncAcceptedComment(currentComments, commentId);

            if (invalidateKey) {
                await invalidate(invalidateKey);
            }
        } catch (error) {
            errorMessage =
                error instanceof Error
                    ? error.message
                    : "解決済みへの更新に失敗しました。";
        } finally {
            isSolving = false;
        }
    }
</script>

<div class="mt-3">
    {#if hasMore && !showAll}
        <button
            class="text-xs text-gray-500 hover:text-indigo-600 mb-2 disabled:opacity-60"
            disabled={isLoadingAll}
            onclick={handleShowAll}
        >
            {#if isLoadingAll}
                コメントを読み込み中...
            {:else}
                以前のコメントをすべて見る ({currentCommentCount})
            {/if}
        </button>
    {/if}

    <div class="space-y-3 not-empty:mb-3">
        {#each visibleComments as comment (comment.id)}
            {@const isAccepted = comment.id === localAcceptedCommentId}

            <div
                class={clsx(
                    "flex gap-3 text-sm group",
                    isAccepted && "bg-green-50 p-2 rounded-lg -mx-2",
                )}
            >
                <UserAvatar
                    userId={comment.author.id}
                    name={comment.author.displayName}
                    src={comment.author.avatarUrl}
                    size={32}
                />
                <div class="flex-1">
                    <div class="flex justify-between items-start">
                        <a href="/users/{comment.author.id}" class="font-bold text-gray-900 hover:text-indigo-700">
                            {comment.author.displayName}
                        </a>
                        <div class="text-xs text-gray-400">
                            {formatDistanceToNow(new Date(comment.createdAt), {
                                addSuffix: true,
                                locale: ja,
                            })}
                        </div>
                    </div>

                    <div class="text-gray-800 break-words">{comment.body}</div>

                    {#if isAccepted}
                        <div
                            class="mt-1 flex items-center text-xs font-bold text-green-700"
                        >
                            <Star class="w-3 h-3 mr-1 fill-current" /> ベストアンサー
                        </div>
                    {:else if localCanSolve}
                        <button
                            class="mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-xs flex items-center text-gray-400 hover:text-green-600 disabled:opacity-60"
                            disabled={isSolving}
                            onclick={() => handleSolve(comment.id)}
                        >
                            <Check class="w-3 h-3 mr-1" /> これで解決にする
                        </button>
                    {/if}
                </div>
            </div>
        {/each}
    </div>

    {#if $sessionUser}
        <div class="flex min-w-0 items-center gap-2">
            <input
                type="text"
                bind:value={newCommentBody}
                aria-label="コメントを書く"
                placeholder="コメントを書く…"
                class="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 hover:bg-white focus:bg-white sm:text-sm"
                onkeydown={(event) => {
                    if (event.key === "Enter" && !event.isComposing) {
                        event.preventDefault();
                        void handleAdd();
                    }
                }}
            />
            <button
                type="button"
                aria-label={isSubmitting ? "コメント送信中" : "コメントを送信"}
                aria-busy={isSubmitting}
                class="inline-flex min-h-11 w-21 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-default disabled:bg-gray-100 disabled:text-gray-600"
                disabled={!newCommentBody.trim() || isSubmitting}
                onclick={handleAdd}
            >
                {#if isSubmitting}
                    <LoaderCircle size={16} class="motion-safe:animate-spin" aria-hidden="true" />送信中
                {:else}
                    <Send size={16} aria-hidden="true" />送信
                {/if}
            </button>
        </div>
    {:else}
        <div class="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-3 text-sm text-gray-600">
            <MessageCircle size={17} class="shrink-0" aria-hidden="true" />
            <span>コメントするには<a href={loginHref} class="font-semibold text-blue-700 hover:underline">ログイン</a>してください。</span>
        </div>
    {/if}

    {#if errorMessage}
        <p role="alert" class="mt-2 text-sm text-rose-700">{errorMessage}</p>
    {/if}
</div>
