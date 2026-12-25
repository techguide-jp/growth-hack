<script lang="ts">
    import {
        getProjectHelpTypeInfo,
        getProjectStageInfo,
        getProjectStatusInfo,
    } from "$lib/constants/project";
    import type { ProjectHelpType, ProjectStage, ProjectStatus } from "$lib/shared/domain";
    import { Calendar, Tag } from "lucide-svelte";
    import { formatDistanceToNow } from "date-fns";
    import { ja } from "date-fns/locale";

    type ProjectCardProject = {
        id: string;
        ownerId: string;
        title: string;
        oneLiner?: string;
        summary?: string;
        helpRequest?: string;
        helpTypes?: ProjectHelpType[];
        projectStage?: ProjectStage | null;
        tags: string[];
        images: string[];
        status: ProjectStatus;
        updatedAt: string;
        ownerName?: string | null;
        ownerAvatarUrl?: string | null;
    };

    interface Props {
        project: ProjectCardProject;
    }

    let { project }: Props = $props();

    let owner = $derived({
        name: project.ownerName ?? "ユーザー",
        avatarUrl: project.ownerAvatarUrl ?? "/avatar.svg",
    });
    let statusInfo = $derived(getProjectStatusInfo(project.status));
    let stageInfo = $derived(getProjectStageInfo(project.projectStage ?? null));
    let oneLiner = $derived(project.oneLiner ?? project.summary ?? "");
    let helpTypes = $derived(
        (project.helpTypes ?? []).map((item) => ({
            value: item,
            ...getProjectHelpTypeInfo(item),
        })),
    );
    let helpRequestPreview = $derived(project.helpRequest?.split("\n")[0] ?? "");
</script>

<article
    class="relative block min-w-0 bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-all overflow-hidden group"
>
    {#if project.images.length > 0}
        <div class="h-40 bg-gray-100 relative overflow-hidden">
            <img
                src={project.images[0]}
                alt=""
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
        </div>
    {/if}
    <div class="p-4">
        <div class="row mb-3">
            <span
                class="px-2 py-1 text-xs font-bold rounded border {statusInfo.badgeClass}"
                title={statusInfo.description}>{statusInfo.label}</span
            >
            <img src={owner?.avatarUrl} alt="" class="w-6 h-6 rounded-full" />
            <a
                href="/users/{project.ownerId}"
                class="relative z-10 text-xs text-gray-600 hover:underline">{owner.name}</a
            >
            <span class="text-xs text-gray-300">|</span>
            <span class="text-xs text-gray-500 flex items-center">
                <Calendar class="w-3 h-3 mr-1" />
                {formatDistanceToNow(new Date(project.updatedAt), {
                    addSuffix: true,
                    locale: ja,
                })} 更新
            </span>
        </div>

        <h3
            class="text-lg font-bold text-gray-900 mb-1 group-hover:text-indigo-600 transition-colors line-clamp-1"
        >
            <a href="/projects/{project.id}" class="after:absolute after:inset-0">{project.title}</a>
        </h3>
        <p class="text-sm text-gray-600 mb-3 line-clamp-2">{oneLiner}</p>

        <div class="mb-3 flex flex-wrap gap-2">
            <span class="rounded-full border px-2 py-1 text-xs font-bold {stageInfo.badgeClass}">
                {stageInfo.label}
            </span>
            {#each helpTypes.slice(0, 2) as helpType}
                <span class="rounded-full bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">
                    {helpType.label}
                </span>
            {/each}
        </div>

        {#if helpRequestPreview}
            <p class="mb-3 line-clamp-2 text-sm text-gray-500">
                募集中: {helpRequestPreview}
            </p>
        {/if}

        <div class="flex flex-wrap gap-1">
            {#each project.tags.slice(0, 4) as tag}
                <a
                    href="/projects?tag={encodeURIComponent(tag)}"
                    class="relative z-10 hover:bg-indigo-100 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800"
                >
                    <Tag class="w-3 h-3 mr-1" />{tag}
                </a>
            {/each}
        </div>
    </div>
</article>
