<script lang="ts">
  import { Flame, Award } from "lucide-svelte";
  import type { activityStats } from "$lib/server/community/activity";
  let { stats }: { stats: Awaited<ReturnType<typeof activityStats>> } = $props();
  const colors = [
    "bg-gray-100",
    "bg-indigo-200",
    "bg-indigo-400",
    "bg-indigo-600",
    "bg-indigo-900",
  ];
</script>

<section class="panel">
  <div class="row mb-3">
    <h2 class="row font-bold grow">
      <Flame class="text-orange-600" size={19} />{stats.current}日連続
    </h2>
    <span class="muted">最長 {stats.longest}日</span>
  </div>
  <figure>
    <figcaption class="mb-2 text-xs text-gray-600">
      過去18週間の進捗・更新・ゴール達成（日本時間）
    </figcaption>
    <div class="grid grid-flow-col grid-rows-7 gap-1 max-w-96" aria-hidden="true">
      {#each stats.heatmap as day}
        <div
          title={day.date + "　" + day.count + "件"}
          class="aspect-square rounded-[3px] {colors[Math.min(day.count, 4)]}"
        ></div>
      {/each}
    </div>

    <details class="mt-2 text-xs text-gray-600">
      <summary class="cursor-pointer">日ごとの件数</summary>
      <ul class="mt-2 max-h-36 overflow-auto">
        {#each stats.heatmap.filter((day) => day.count > 0).reverse() as day}<li>
            {day.date}　{day.count}件
          </li>{:else}<li>まだ活動がありません。</li>{/each}
      </ul>
    </details>
  </figure>
  {#if stats.badges.length}
    <h3 class="mt-5 mb-2 font-bold text-sm">獲得バッジ</h3>
    <div class="row">
      {#each stats.badges as badge}<span class="chip gap-1"><Award size={16} />{badge}</span>{/each}
    </div>
  {/if}
</section>
