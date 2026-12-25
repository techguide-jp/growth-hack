<script lang="ts">
  import ApiForm from "./ApiForm.svelte";
  let {
    targetId,
    targetType,
    stats,
    canFollow,
  }: {
    targetId: string;
    targetType: "user" | "project";
    stats: { following: boolean; count: number };
    canFollow: boolean;
  } = $props();
</script>

<div class="row">
  {#if canFollow}
    <ApiForm
      endpoint="/api/follows"
      method={stats.following ? "DELETE" : "POST"}
      payload={{ targetType, targetId }}
      secondary={stats.following}
      label={stats.following ? "フォロー解除" : "フォローする"}
      success={stats.following ? "フォローを解除しました。" : "フォローしました。"}
    />
  {/if}
  <span class="muted">フォロワー {stats.count}人</span>
</div>
