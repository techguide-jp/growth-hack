<script lang="ts">
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  import Notices from "$lib/components/events/Notices.svelte";
  import EventSchedule from "$lib/components/events/EventSchedule.svelte";
</script>

<svelte:head><title>イベント | Growth Hack</title></svelte:head>

<div class="space-y-6">
  <div>
    <h1 class="text-2xl font-bold">イベント</h1>
    <p class="mt-2 text-sm text-gray-600">TechGuideの主催・共同主催イベントと、Growth Hackのイベントルーム</p>
  </div>
  <Notices items={data.notices} />
  <EventSchedule schedule={data.schedule} />
</div>
