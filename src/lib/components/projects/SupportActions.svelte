<script lang="ts">
  import ApiForm from "../shared/ApiForm.svelte";
  import type { SupportRecordStatus } from "$lib/shared/domain";
  let { id, status, owner }: { id: string; status: SupportRecordStatus; owner: boolean } = $props();
  const labels = {
    awaiting_owner: "受領確認待ち",
    confirmed: "受領済み",
    rejected: "却下済み",
    cancelled: "取消済み",
  };
</script>

<div class="row">
  <span class="muted">{labels[status]}</span>
  {#if status === "awaiting_owner"}
    {#if owner}
      <ApiForm
        endpoint="/api/support-records/{id}/owner-confirm"
        label="受領を確定"
        confirmText="外部サービスで入金を確認しましたか？ 金額とメッセージが公開されます。"
      />
      <ApiForm
        endpoint="/api/support-records/{id}/reject"
        label="却下"
        secondary
        confirmText="この支援記録を却下しますか？"
      />
    {:else}
      <ApiForm
        endpoint="/api/support-records/{id}/cancel"
        label="取り消す"
        secondary
        confirmText="この支援記録を取り消しますか？"
      />
    {/if}
  {/if}
</div>
