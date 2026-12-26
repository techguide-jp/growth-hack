<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { page } from "$app/state";
    import { Check, LoaderCircle } from "lucide-svelte";
    import { REACTION_KIND_VALUES, type ReactionKind, type ReactionTargetType } from "$lib/shared/domain";
    import {
        createEmptyTimelineReactionSummary,
        type TimelineReactionSummary,
    } from "$lib/shared/timeline";

    interface Props {
        targetId: string;
        targetType: ReactionTargetType;
        reactions?: TimelineReactionSummary[];
        invalidateKey?: string | null;
    }

    let {
        targetId,
        targetType,
        reactions = createEmptyTimelineReactionSummary(),
        invalidateKey = null,
    }: Props = $props();

    const options = {
        clap: { label: "拍手", color: "#b56604" },
        like: { label: "いいね", color: "#d73051" },
        idea: { label: "なるほど", color: "#a66a00" },
        fire: { label: "アツい", color: "#d94712" },
        help: { label: "助ける", color: "#007d78" },
    } satisfies Record<ReactionKind, { label: string; color: string }>;

    let current = $derived(reactions);
    let loginHref = $derived(`/login?next=${encodeURIComponent(page.url.pathname + page.url.search)}`);
    let pending = $state<ReactionKind | null>(null);
    let errorMessage = $state("");
    let announcement = $state("");

    async function handleToggle(kind: ReactionKind) {
        if (pending || !page.data.me) return;

        errorMessage = "";
        announcement = "";
        pending = kind;
        const previous = current;
        const hadReacted = previous.some((item) => item.kind === kind && item.reactedByMe);
        current = previous.map((item) =>
            item.kind === kind
                ? { kind, reactedByMe: !hadReacted, count: Math.max(0, item.count + (hadReacted ? -1 : 1)) }
                : item,
        );

        try {
            const response = await fetch("/api/reactions", {
                method: hadReacted ? "DELETE" : "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ targetId, targetType, kind }),
            });
            const payload = (await response.json().catch(() => null)) as
                | { message?: string; reactions?: TimelineReactionSummary[] }
                | null;
            if (!response.ok || !payload?.reactions) {
                current = previous;
                errorMessage = payload?.message ?? "リアクションの更新に失敗しました。";
                return;
            }
            current = payload.reactions;
            announcement = options[kind].label + (hadReacted ? "を取り消しました。" : "を送りました。");
            if (invalidateKey) void invalidate(invalidateKey);
        } catch {
            current = previous;
            errorMessage = "通信できませんでした。もう一度お試しください。";
        } finally {
            pending = null;
        }
    }
</script>

<div class="reaction-bar">
    <div role="group" aria-label="リアクション" class="choices">
        {#each REACTION_KIND_VALUES as kind (kind)}
            {@const state = current.find((item) => item.kind === kind)}
            {@const count = state?.count ?? 0}
            {@const selected = state?.reactedByMe ?? false}
            {@const { label, color } = options[kind]}
            {#snippet content()}
                <span class="symbol" aria-hidden="true">
                    {#if pending === kind}
                        <LoaderCircle size={22} class="motion-safe:animate-spin" />
                    {:else}
                        <svg width="24" height="24" viewBox="0 0 256 256">
                            <use href="/reactions.svg#{kind}" />
                        </svg>
                    {/if}
                    {#if count}
                        <span class="count">{count > 99 ? "99+" : count}</span>
                    {/if}
                </span>
                <span>{label}</span>
                {#if selected && pending !== kind}
                    <span class="checked" aria-hidden="true"><Check size={11} strokeWidth={3} /></span>
                {/if}
            {/snippet}
            {#if page.data.me}
                <button
                    type="button"
                    class="reaction-button"
                    style:--accent={color}
                    aria-label={`${label} ${count}件`}
                    aria-pressed={selected}
                    aria-busy={pending === kind}
                    aria-disabled={pending !== null}
                    title={selected ? label + "を取り消す" : label + "を送る"}
                    onclick={() => handleToggle(kind)}
                >
                    {@render content()}
                </button>
            {:else}
                <a
                    href={loginHref}
                    class="reaction-button"
                    style:--accent={color}
                    aria-label={`${label} ${count}件、ログインしてリアクションする`}
                    title="ログインしてリアクションする"
                >
                    {@render content()}
                </a>
            {/if}
        {/each}
    </div>
    <span class="sr-only" role="status">{pending ? options[pending].label + "を更新中" : announcement}</span>
    {#if errorMessage}
        <p role="alert" class="mt-2 text-sm text-rose-700">{errorMessage}</p>
    {/if}
</div>

<style>
    .reaction-bar {
        container-type: inline-size;
        min-width: 0;
        flex: 1 1 auto;
    }

    .choices {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: clamp(0.25rem, 1.6cqi, 0.625rem);
        max-width: 37rem;
    }

    .reaction-button {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 3.5rem;
        padding: 0.25rem 0;
        gap: 0.125rem;
        background: white;
        color: #293344;
        border: 1px solid #cfd6e0;
        border-radius: 0.625rem;
        font-size: clamp(0.65rem, 4.3cqi, 0.8125rem);
        line-height: 1.3;
        font-weight: 600;
        transition: border-color 150ms, background-color 150ms;
    }

    .symbol {
        display: inline-flex;
        align-items: center;
        height: 1.5rem;
        color: var(--accent);
    }

    .count {
        color: #344054;
        font-size: 0.6875rem;
        font-variant-numeric: tabular-nums;
        margin-left: 0.125rem;
    }

    .checked {
        position: absolute;
        top: -0.25rem;
        right: -0.125rem;
        padding: 0.125rem;
        border-radius: 50%;
        color: white;
        background-color: var(--accent);
    }

    @media (hover: hover) {
        .reaction-button:hover {
            border-color: var(--accent);
            background-color: color-mix(in srgb, var(--accent) 4%, white);
        }
    }

    .reaction-button[aria-pressed="true"] {
        border-color: var(--accent);
        background-color: color-mix(in srgb, var(--accent) 9%, white);
    }

    .reaction-button[aria-busy="true"] {
        cursor: wait;
    }

    @container (width < 18rem) {
        .symbol svg {
            width: 1.25rem;
        }
        .count {
            margin-left: 0;
        }
    }

    @container (min-width: 35rem) {
        .reaction-button {
            flex-direction: row;
            gap: 0.375rem;
            min-height: 2.75rem;
            font-size: 0.875rem;
        }

        .symbol:has(.count) svg {
            width: 1.25rem;
        }
    }
</style>
