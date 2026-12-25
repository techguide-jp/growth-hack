<script lang="ts">
  import ApiForm from "../shared/ApiForm.svelte";
  import SupportActions from "./SupportActions.svelte";
  import type { supportPanel } from "$lib/server/community/support";
  let {
    projectId,
    owner,
    userId,
    panel,
  }: {
    projectId: string;
    owner: boolean;
    userId?: string;
    panel: Awaited<ReturnType<typeof supportPanel>>;
  } = $props();
</script>

<div class="grid gap-5 md:grid-cols-2 items-start">
  <section class="panel space-y-4">
    <h2 class="section-title">外部サービスで支援する</h2>
    <p class="muted">
      支払いはリンク先で行います。Growth Hackでは支援の記録と受領確認のみを扱います。
    </p>
    {#each panel.links as link}
      <div class="row">
        {#if URL.canParse(link.url) && ["https:", "http:"].includes(new URL(link.url).protocol)}
          <a class="link" target="_blank" rel="noopener noreferrer" href={link.url}
            >{link.kind}（{new URL(link.url).hostname}）↗</a
          >
        {:else}<span class="muted">{link.kind}のURLを確認してください。</span>{/if}
        {#if owner}<ApiForm
            endpoint="/api/support-links/{link.id}"
            method="DELETE"
            label="リンクを削除"
            secondary
            confirmText="この支援リンクを削除しますか？"
          />{/if}
      </div>
    {:else}<p class="muted">支援リンクはまだありません。</p>{/each}
    {#if owner}
      <ApiForm endpoint="/api/projects/{projectId}/support-links" label="支援リンクを追加" reset>
        <label>サービス名<input class="field w-full" name="kind" required maxlength="40" /></label>
        <label
          >支援先URL<input
            class="field w-full"
            name="url"
            type="url"
            placeholder="https://"
            required
          /></label
        >
      </ApiForm>
    {:else if userId}
      <h3 class="font-bold">支払い済みの支援を記録</h3>
      <ApiForm
        endpoint="/api/projects/{projectId}/support-records"
        label="支援を記録"
        reset
        transform={(f) => ({ ...f, amountJpy: Number(f.amountJpy) })}
        success="受領確認を依頼しました。"
      >
        <label
          >支援額（円）<input
            class="field w-full"
            type="number"
            name="amountJpy"
            min="1"
            max="100000000"
            required
          /></label
        >
        <label
          >メッセージ（任意）<textarea class="field w-full" name="message" maxlength="1000"
          ></textarea></label
        >
        <label
          >取引参照ID（任意・当事者のみ）<input
            class="field w-full"
            name="externalReference"
            maxlength="191"
          /></label
        >
        <p class="muted">
          確定後は支援者名・金額・メッセージが公開されます。カード情報や個人情報は入力しないでください。
        </p>
      </ApiForm>
    {:else}<a href="/login?next=%2Fprojects%2F{projectId}%3Ftab%3Dsupport" class="link"
        >ログインして記録</a
      >{/if}
  </section>
  <section class="panel">
    <h2 class="section-title">受領済みの支援　¥{panel.total.toLocaleString("ja-JP")}</h2>
    {#each panel.records as record (record.id)}
      <div class="space-y-2 border-t border-gray-100 py-4">
        <div class="row justify-between">
          <a class="link" href="/users/{record.supporterUserId}">{record.name}</a><strong
            >¥{record.amountJpy.toLocaleString("ja-JP")}</strong
          >
        </div>
        {#if record.message}<p class="whitespace-pre-wrap">{record.message}</p>{/if}
        <SupportActions {owner} id={record.id} status={record.status} />
      </div>
    {:else}<p class="muted">まだ支援記録はありません。</p>{/each}
  </section>
</div>
