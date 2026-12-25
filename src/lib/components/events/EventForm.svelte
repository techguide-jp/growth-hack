<script lang="ts">
  import type { CreateEventInput } from "$lib/shared/domain";
  import { jstInput } from "$lib/shared/dates";
  import ApiForm from "../shared/ApiForm.svelte";
  let {
    item,
  }: {
    item?: Omit<CreateEventInput, "startAt" | "endAt"> & { id: string; startAt: Date; endAt: Date };
  } = $props();
</script>

<ApiForm
  endpoint={item ? "/api/admin/events/" + item.id : "/api/admin/events"}
  method={item ? "PATCH" : "POST"}
  label={item ? "変更を保存" : "イベントを作成"}
  reset={!item}
  transform={(f) => ({ ...f, startAt: f.startAt + ":00+09:00", endAt: f.endAt + ":00+09:00" })}
>
  <label
    >イベント名<input
      class="field w-full"
      name="title"
      required
      maxlength="120"
      value={item?.title ?? ""}
    /></label
  >
  <label
    >イベント説明<textarea
      class="field w-full"
      name="description"
      rows="4"
      required
      maxlength="5000"
      value={item?.description ?? ""}></textarea></label
  >
  <div class="grid gap-3 sm:grid-cols-2">
    <label class="min-w-0"
      >開始日時（日本時間）<input
        class="field w-full"
        name="startAt"
        type="datetime-local"
        required
        value={item ? jstInput(item.startAt) : ""}
      /></label
    >
    <label class="min-w-0"
      >終了日時（日本時間）<input
        class="field w-full"
        name="endAt"
        type="datetime-local"
        required
        value={item ? jstInput(item.endAt) : ""}
      /></label
    >
  </div>
  <label
    >公開状態
    <select class="field ml-2" name="status">
      <option value="draft">下書き</option><option
        value="published"
        selected={item?.status === "published"}>公開</option
      >
    </select>
  </label>
</ApiForm>
