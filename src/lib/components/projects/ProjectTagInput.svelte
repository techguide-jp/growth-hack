<script lang="ts">
  import { X } from "lucide-svelte";

  interface Props {
    id?: string;
    suggestions?: { name: string; count: number }[];
    name?: string;
    value?: string;
    placeholder?: string;
    helperText?: string;
    emptyStateLabel?: string;
    maxItems?: number;
    invalid?: boolean;
    describedBy?: string | undefined;
  }

  let {
    id = "tags",
    suggestions = [],
    name = "tags",
    value = $bindable(""),
    placeholder = "タグを入力して Enter で追加",
    helperText = "入力して Enter で追加。不要な項目はチップ右の × で削除できます。",
    emptyStateLabel = "項目を追加",
    maxItems = 20,
    invalid = false,
    describedBy = undefined,
  }: Props = $props();

  let tagInput = $state("");
  let isComposing = $state(false);
  let tags = $derived(parseTags(value));
  let focused = $state(false);
  let active = $state(-1);
  let matches = $derived(
    focused
      ? suggestions
          .filter(
            (s) =>
              s.name.toLowerCase().includes(tagInput.trim().toLowerCase()) &&
              !tags.some((t) => t.toLowerCase() === s.name.toLowerCase()),
          )
          .slice(0, 6)
      : [],
  );

  function parseTags(raw: string) {
    const seen = new Set<string>();

    return raw
      .split(/[,\n]/)
      .map((tag) => tag.trim())
      .filter((tag) => {
        if (tag.length === 0) {
          return false;
        }

        const key = tag.toLowerCase();

        if (seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });
  }

  function addTags(raw: string) {
    if (tags.length >= maxItems) {
      tagInput = "";
      return;
    }

    const nextTags = parseTags(`${tags.join(",")},${raw}`).slice(0, maxItems);

    if (nextTags.length === tags.length) {
      tagInput = "";
      return;
    }

    value = nextTags.join(",");
    active = -1;
    tagInput = "";
  }

  function removeTag(tagToRemove: string) {
    value = tags.filter((tag) => tag !== tagToRemove).join(",");
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isComposing || event.isComposing) {
      return;
    }

    if (event.key === "Escape") {
      focused = false;
      active = -1;
      return;
    }
    if (matches.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      active =
        event.key === "ArrowDown"
          ? (active + 1) % matches.length
          : active < 1
            ? matches.length - 1
            : active - 1;
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      addTags(matches[active]?.name ?? tagInput);
      return;
    }

    if (event.key === "Backspace" && tagInput.length === 0 && tags.length > 0) {
      event.preventDefault();
      value = tags.slice(0, -1).join(",");
    }
  }

  function handleBlur() {
    focused = false;
    active = -1;
    addTags(tagInput);
  }
</script>

<div class="space-y-2">
  <div
    class="flex flex-wrap items-center gap-2 rounded-lg border bg-white px-4 py-3 {invalid
      ? 'border-rose-300 focus-within:border-rose-400 focus-within:ring-1 focus-within:ring-rose-300'
      : 'border-gray-300 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500'}"
  >
    {#each tags as tag (tag)}
      <span
        class="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700"
      >
        <span>{tag}</span>
        <button
          type="button"
          class="rounded-full text-indigo-500 hover:text-indigo-700"
          aria-label={`${tag} を削除`}
          onclick={() => removeTag(tag)}
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </span>
    {/each}

    <input
      {id}
      type="text"
      bind:value={tagInput}
      class="min-w-[10rem] flex-1 border-0 p-0 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-0"
      placeholder={tags.length === 0 ? placeholder : emptyStateLabel}
      disabled={tags.length >= maxItems}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      onkeydown={handleKeydown}
      onfocus={() => {
        focused = true;
        active = -1;
      }}
      oninput={() => {
        focused = true;
        active = -1;
      }}
      role={suggestions.length ? "combobox" : undefined}
      aria-autocomplete={suggestions.length ? "list" : undefined}
      aria-expanded={suggestions.length ? !!matches.length : undefined}
      aria-controls={matches.length ? id + "-options" : undefined}
      aria-activedescendant={matches[active] ? id + "-option-" + active : undefined}
      onblur={handleBlur}
      oncompositionstart={() => (isComposing = true)}
      oncompositionend={() => (isComposing = false)}
    />
  </div>

  {#if matches.length}
    <div
      id={id + "-options"}
      role="listbox"
      aria-label="タグ候補"
      class="rounded-lg border border-gray-200 p-1"
    >
      {#each matches as item, i}
        <button
          type="button"
          tabindex="-1"
          role="option"
          aria-selected={active === i}
          id={id + "-option-" + i}
          class="flex justify-between gap-3 rounded-md text-left px-3 w-full py-2 text-sm hover:bg-indigo-50 aria-selected:bg-indigo-100"
          onmousedown={(e) => e.preventDefault()}
          onclick={() => addTags(item.name)}>{item.name}<span>{item.count}件</span></button
        >
      {/each}
    </div>
  {/if}
  <input type="hidden" {name} value={tags.join(",")} />

  <p class="text-xs text-gray-500">{helperText}</p>
</div>
