<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import type { Snippet } from "svelte";
  import { LoaderCircle } from "lucide-svelte";
  interface Props {
    endpoint: string;
    method?: "POST" | "PUT" | "PATCH" | "DELETE";
    label: string;
    success?: string;
    payload?: Record<string, unknown>;
    children?: Snippet;
    secondary?: boolean;
    reset?: boolean;
    confirmText?: string;
    transform?: (data: Record<string, string>) => unknown;
    destination?: (result: { id: string }) => string;
  }
  let {
    endpoint,
    method = "POST",
    label,
    success = "保存しました。",
    payload = {},
    children,
    secondary = false,
    reset = false,
    confirmText,
    transform,
    destination,
  }: Props = $props();
  // 初期表示中の通常フォーム送信を防ぎ、JSON の送信準備ができたら操作可能にする。
  let ready = $state(false);
  $effect(() => { ready = true; });
  let pending = $state(false);
  let error = $state("");
  let message = $state("");

  async function submit(e: SubmitEvent & { currentTarget: HTMLFormElement }) {
    e.preventDefault();
    const form = e.currentTarget;
    if (pending || (confirmText && !window.confirm(confirmText))) return;
    pending = true;
    error = "";
    message = "";
    const successMessage = success;
    let saved = false;
    try {
      const fields = Object.fromEntries(new FormData(form)) as Record<string, string>;
      const body = transform ? transform(fields) : { ...fields, ...payload };
      const res = await fetch(endpoint, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        error = result?.message ?? "保存に失敗しました。入力を確認してください。";
        return;
      }
      saved = true;
      if (reset) form.reset();
      if (destination) {
        await goto(destination(result), { refreshAll: true });
        return;
      }
      await invalidateAll();
      message = successMessage;
    } catch {
      error = saved
        ? "保存しました。最新の表示にするには再読み込みしてください。"
        : "通信に失敗しました。接続を確認してから再試行してください。";
    } finally {
      pending = false;
    }
  }
</script>

<form
  method="POST"
  onsubmit={submit}
  aria-busy={pending}
  class="min-w-0"
  oninput={() => {
    error = "";
    message = "";
  }}
>
  {#if children}
    <fieldset class="mb-3 grid min-w-0 gap-3 text-sm" disabled={pending}>
      {@render children()}
    </fieldset>
  {/if}
  <button type="submit" class={secondary ? "secondary" : "primary"} disabled={!ready || pending}>
    {#if pending}<LoaderCircle
        class="animate-spin motion-reduce:animate-none"
        size={16}
      />処理中…{:else}{label}{/if}
  </button>
  {#if error}<p class="mt-2 text-sm text-rose-700" role="alert">{error}</p>{/if}
  {#if message}<p class="mt-1 text-sm text-emerald-800" role="status" class:sr-only={!children}>
      {message}
    </p>{/if}
</form>
