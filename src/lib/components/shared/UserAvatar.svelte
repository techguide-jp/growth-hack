<script lang="ts" module>
  const initials = new Intl.Segmenter("ja", { granularity: "grapheme" });
  const colors = ["#974326", "#2156af", "#00766d", "#865320", "#934054"];
  const sizes = {
    24: "size-6 text-xs",
    32: "size-8 text-sm",
    40: "size-10 text-lg",
    64: "size-16 text-2xl",
  };
</script>

<script lang="ts">
  interface Props {
    userId: string;
    name: string;
    src?: string | null;
    size?: keyof typeof sizes;
  }

  let { userId, name, src, size = 40 }: Props = $props();
  let failed = $state<string | null>(null);
  let initial = $derived(initials.segment(name.trim()).containing(0)?.segment ?? "?");
  let colorIndex = $derived(
    Array.from(userId).reduce((sum, c) => sum + c.charCodeAt(0), 0) % colors.length,
  );
</script>

{#if src && src !== "/avatar.svg" && src !== failed}
  <img
    {src}
    alt=""
    class="{sizes[size]} shrink-0 rounded-full object-cover"
    onerror={() => (failed = src ?? null)}
  />
{:else}
  <span
    aria-hidden="true"
    class="{sizes[size]} inline-grid shrink-0 place-items-center rounded-full text-white font-bold leading-none"
    style:background-color={colors[colorIndex]}
  >{initial}</span>
{/if}
