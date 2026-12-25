import { TIMELINE_INVALIDATION_KEY } from "$lib/shared/timeline";
import { projectPage } from "$lib/server/community/project-page";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { getProjectViewById } from "$lib/server/repositories/projects";
import {
  canViewerAccessProject,
  listReactionSummaryForTarget,
} from "$lib/server/repositories/timeline";
import {
  isProjectSuccessToast,
  type ProjectSuccessToast,
} from "$lib/shared/project-form";

export const load: PageServerLoad = async ({
  locals,
  params,
  url,
  depends,
}) => {
  depends(TIMELINE_INVALIDATION_KEY);
  const project = await getProjectViewById(params.id);
  if (
    !project ||
    !canViewerAccessProject(
      { status: project.status, ownerUserId: project.ownerId },
      locals.user?.id,
    )
  ) {
    throw error(404, "プロジェクトが見つかりません。");
  }
  const canEdit = project.ownerId === locals.user?.id;
  const published = project.status === "published";
  const [community, projectReactions] = await Promise.all([
    published
      ? projectPage(params.id, locals.user?.id, canEdit, url.searchParams)
      : null,
    published
      ? listReactionSummaryForTarget("project", params.id, locals.user?.id)
      : [],
  ]);

  const toastParam = url.searchParams.get("toast");
  const successToast: ProjectSuccessToast | null = isProjectSuccessToast(
    toastParam,
  )
    ? toastParam
    : null;

  return {
    community,
    canEdit,
    project,
    projectReactions,
    successToast,
  };
};
