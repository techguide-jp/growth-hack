<script lang="ts">
  let { activeTab, counts }: { activeTab: string; counts: Record<string, number> } = $props();
  const tabs = {
    overview: "概要",
    updates: "更新",
    roadmap: "ロードマップ",
    reviews: "レビュー",
    comments: "コメント",
    help: "仲間募集",
    support: "応援・支援",
    chat: "会話",
  };
</script>

<nav class="row border-b border-gray-200 mb-6 gap-1 sm:gap-3" aria-label="作品の詳細">
  {#each Object.entries(tabs) as [id, label]}
    <a
      href="?tab={id}#project-tabs"
      class="border-b-2 px-2 py-3 text-sm font-medium {activeTab === id
        ? 'border-indigo-600 text-indigo-700'
        : 'border-transparent hover:border-gray-400 text-gray-600'}"
      aria-current={activeTab === id ? "page" : undefined}
    >
      {label}{counts[id] != null ? " (" + counts[id] + ")" : ""}
    </a>
  {/each}
</nav>
