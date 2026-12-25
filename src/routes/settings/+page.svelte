<script lang="ts">
    import ApiForm from "$lib/components/shared/ApiForm.svelte";
    import type { NotificationRuleId, NotificationSettingsPayload } from "$lib/shared/settings";
    import { notificationSettingsInputSchema, NOTIFICATION_SETTINGS_PATH } from "$lib/shared/settings";
    import { page } from "$app/state";
    import { Bell, Save, Rocket, Heart, Users, Calendar } from "lucide-svelte";
    import type { PageProps } from "./$types";

    type SettingsFormValues = {
        focusModes?: string[];
        notificationSettings?: NotificationSettingsPayload | null;
    };

    let { data, form }: PageProps = $props();
    let saving = $state("");
    const notificationsFirst = $derived(page.url.searchParams.get("section") === "notifications");
    const channels = [
        { id: "inApp", label: "アプリ内" },
        { id: "email", label: "メール" },
    ] as const;

    const MODES = [
        { id: "post", label: "作品を投稿したい", icon: Rocket },
        { id: "support", label: "応援したい", icon: Heart },
        { id: "collab", label: "仲間を見つけたい", icon: Users },
        { id: "event", label: "イベント情報を追いたい", icon: Calendar },
    ] as const;

    const notificationLabels: Record<NotificationRuleId, string> = {
        comment: "コメント・レビュー・参加申請",
        reaction: "リアクション・応援したゴールの達成",
        message: "メッセージ",
        support: "支援記録",
        announcement: "運営告知",
    };

    function getFormValues(): SettingsFormValues | null {
        if (!form || !("values" in form)) {
            return null;
        }

        return (form.values as SettingsFormValues | null) ?? null;
    }

    let selectedModes = $state<string[]>((() => [...data.preferences.focusModes])());
    let notificationSettings = $state<NotificationSettingsPayload>((() => data.notificationSettings)());

    let serializedFocusModes = $derived(JSON.stringify(selectedModes));
    let serializedNotificationSettings = $derived(JSON.stringify(notificationSettings));
    let notificationRules = $derived(
        (
            Object.entries(notificationSettings.rules) as Array<
                [NotificationRuleId, NotificationSettingsPayload["rules"][NotificationRuleId]]
            >
        ).map(([id, rule]) => ({
            id,
            label: notificationLabels[id],
            inApp: rule.inApp,
            email: rule.email,
        })),
    );
    let focusSaved = $derived(form?.intent === "focus" && form?.success === true);
    let notificationSaved = $derived(form?.intent === "notifications" && form?.success === true);
    let focusError = $derived(form?.intent === "focus" ? (form?.message ?? "") : "");
    let notificationError = $derived(form?.intent === "notifications" ? (form?.message ?? "") : "");

    function toggleMode(modeId: string) {
        if (selectedModes.includes(modeId)) {
            selectedModes = selectedModes.filter((id) => id !== modeId);
            return;
        }
        selectedModes = [...selectedModes, modeId];
    }

    function updateRule(index: number, channel: "inApp" | "email", value: boolean) {
        const target = notificationRules[index];
        if (!target) {
            return;
        }

        notificationSettings = {
            ...notificationSettings,
            rules: {
                ...notificationSettings.rules,
                [target.id]: {
                    ...notificationSettings.rules[target.id],
                    [channel]: value,
                },
            },
        };
    }

    $effect(() => {
        selectedModes = [...(getFormValues()?.focusModes ?? data.preferences.focusModes)];
    });

    $effect(() => {
        const parsedNotificationSettings = notificationSettingsInputSchema.safeParse(
            getFormValues()?.notificationSettings,
        );

        notificationSettings = parsedNotificationSettings.success
            ? parsedNotificationSettings.data
            : data.notificationSettings;
    });
</script>

<svelte:head><title>{notificationsFirst ? "通知設定" : "設定"} | Growth Hack</title></svelte:head>

<div class="max-w-5xl mx-auto space-y-6">
    <div>
        <h1 class="text-3xl font-bold text-gray-900">設定</h1>
        <p class="text-gray-500 mt-1">公開プロフィール、作業状況、フォーカスと通知を設定できます。</p>
    </div>

    {#if notificationsFirst}{@render notificationPanel()}{/if}
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <section id="profile" class="panel scroll-mt-20">
            <h2 class="section-title">公開プロフィール</h2>
            <ApiForm endpoint="/api/me/profile" method="PUT" label="プロフィールを保存">
                <label
                    >表示名<input
                        class="field w-full"
                        name="name"
                        value={data.me?.name}
                        maxlength="100"
                        required
                    /></label
                >
                <label
                    >自己紹介<textarea
                        class="field w-full"
                        name="bio"
                        value={data.profile.bio}
                        maxlength="1000"></textarea></label
                >
                <label
                    >ウェブサイト<input
                        name="website"
                        type="url"
                        class="field w-full"
                        value={data.profile.website ?? ""}
                        placeholder="https://"
                    /></label
                >
            </ApiForm>
            <a class="link block mt-3" href="/users/{data.me?.id}">プロフィールを確認</a>
        </section>
        <section class="panel">
            <h2 class="section-title">作業状況</h2>
            <ApiForm endpoint="/api/presence" method="PUT" label="作業状況を保存">
                <label
                    >現在の作業<input
                        class="field w-full"
                        name="statusText"
                        maxlength="100"
                        value={data.presence?.statusText ?? ""}
                    /></label
                >
                <label
                    >作業中の作品
                    <select name="nowProjectId" class="field w-full">
                        <option value="">なし</option>
                        {#each data.projects as item}<option
                                value={item.id}
                                selected={item.id === data.presence?.projectId}>{item.title}</option
                            >{/each}
                    </select>
                </label>
                <p class="muted">作業状況と最終アクティブ時刻はプロフィールに表示されます。</p>
            </ApiForm>
        </section>
    </div>
    <section id="focus" class="panel scroll-mt-20">
        <form method="POST" action="/settings#focus" onsubmit={() => (saving = "focus")} aria-busy={saving === "focus"}>
            <input type="hidden" name="intent" value="focus" />
            <input type="hidden" name="focusModes" value={serializedFocusModes} />

            <div class="flex items-center justify-between mb-4">
                <h2 class="text-xl font-bold text-gray-900">フォーカス設定</h2>
                <button
                    type="submit"
                    disabled={saving !== ""}
                    class="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700"
                >
                    <Save class="w-4 h-4 mr-1.5" />
                    {saving === "focus" ? "保存中…" : "保存"}
                </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                {#each MODES as mode}
                    <button
                        type="button"
                        aria-pressed={selectedModes.includes(mode.id)}
                        class="flex items-center gap-3 px-4 py-3 border rounded-lg text-left transition-colors {selectedModes.includes(
                            mode.id,
                        )
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 hover:bg-gray-50'}"
                        onclick={() => toggleMode(mode.id)}
                    >
                        <mode.icon class="w-5 h-5" />
                        <span class="font-medium">{mode.label}</span>
                    </button>
                {/each}
            </div>

            {#if focusError}
                <p class="text-sm text-red-600 mt-3">{focusError}</p>
            {/if}
            {#if focusSaved}
                <p class="text-sm text-green-600 mt-3">フォーカス設定を保存しました。</p>
            {/if}
        </form>
    </section>

    {#if !notificationsFirst}{@render notificationPanel()}{/if}
</div>

{#snippet notificationPanel()}
    <section id="notifications" class="panel scroll-mt-20" aria-labelledby="notifications-title" tabindex="-1">
        <form
            method="POST"
            action={NOTIFICATION_SETTINGS_PATH}
            onsubmit={() => (saving = "notifications")}
            aria-busy={saving === "notifications"}
        >
            <input type="hidden" name="intent" value="notifications" />
            <input type="hidden" name="notificationSettings" value={serializedNotificationSettings} />

            <div class="flex items-center justify-between mb-4">
                <h2 id="notifications-title" class="text-xl font-bold text-gray-900 flex items-center">
                    <Bell class="w-5 h-5 mr-2 text-indigo-600" />
                    通知設定
                </h2>
                <button
                    type="submit"
                    disabled={saving !== ""}
                    class="primary min-w-24"
                >
                    <Save class="w-4 h-4 mr-1.5" />
                    {saving === "notifications" ? "保存中…" : "保存"}
                </button>
            </div>

            {#if notificationError}
                <p role="alert" class="text-sm text-rose-700 mb-3">{notificationError}</p>
            {/if}
            {#if notificationSaved}
                <p role="status" class="text-sm text-emerald-800 mb-3">通知設定を保存しました。</p>
            {/if}
            <table class="w-full table-fixed text-sm">
                <thead>
                    <tr class="border-b border-gray-200 text-gray-600">
                        <th scope="col" class="py-2 text-left font-medium">通知種別</th>
                        {#each channels as channel}
                            <th scope="col" class="w-16 sm:w-28 whitespace-nowrap py-2 font-medium">{channel.label}</th>
                        {/each}
                    </tr>
                </thead>
                <tbody>
                    {#each notificationRules as rule, index}
                        <tr class="border-b border-gray-100 last:border-b-0">
                            <th scope="row" class="py-3 pr-2 text-left font-medium text-gray-800 text-pretty">
                                {rule.label}
                            </th>
                            {#each channels as channel}
                                <td>
                                    <label class="flex min-h-12 cursor-pointer items-center justify-center rounded-lg hover:bg-indigo-50">
                                        <input
                                            class="size-5 cursor-pointer accent-indigo-600"
                                            type="checkbox"
                                            aria-label={rule.label + "の" + channel.label + "通知"}
                                            checked={rule[channel.id]}
                                            disabled={saving !== ""}
                                            onchange={(event) => updateRule(index, channel.id, event.currentTarget.checked)}
                                        />
                                    </label>
                                </td>
                            {/each}
                        </tr>
                    {/each}
                </tbody>
            </table>

            <div class="mt-6 flex flex-wrap items-center gap-3 text-sm">
                <span class="font-medium text-gray-700">ダイジェスト配信の希望（現在は設定のみ）</span>
                <select
                    aria-label="ダイジェスト配信の希望頻度"
                    bind:value={notificationSettings.digestFrequency}
                    disabled={saving !== ""}
                    class="field"
                >
                    <option value="none">希望しない</option>
                    <option value="daily">日次（将来実装）</option>
                    <option value="weekly">週次（将来実装）</option>
                </select>
            </div>
        </form>
    </section>
{/snippet}
