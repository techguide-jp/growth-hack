import { replaceProjectEvents } from "./discovery";
import { memberCondition, type Tx } from "$lib/server/community/access";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import { listReferencedProjectScreenshotUrls } from "$lib/server/media/reference-service";
import {
  deleteProjectScreenshotFiles,
  saveProjectScreenshotFiles,
} from "$lib/server/projects/screenshots";
import {
  events,
  projectEvents,
  reviews,
  reactions,
  supportRecords,
  projectMembers,
  projectScreenshots,
  projectTags,
  projects,
  tags,
  timelinePosts,
  users,
} from "$lib/server/db/schema";
import type {
  CreateProjectInput,
  ProjectHelpType,
  ProjectStage,
  ProjectStatus,
  UpdateProjectInput,
} from "$lib/shared/domain";

type ListProjectsOptions = {
  ownerUserId?: string;
  statuses?: ProjectStatus[];
  search?: string;
  limit?: number;
  offset?: number;
  tag?: string;
  eventId?: string;
  sort?: string;
  includeDraftsFor?: string;
};

type ProjectAssetOptions = {
  projectId?: string;
  keptImageUrls?: string[];
  screenshotFiles?: File[];
  stagedImageUrls?: string[];
  uploaderUserId: string;
};

type ProjectCreatedTimelinePostOptions = {
  authorUserId: string;
  now: Date;
  projectId: string;
  title: string;
  oneLiner: string;
};

function mergeProjectScreenshotUrls(...groups: string[][]) {
  return [...new Set(groups.flatMap((group) => group))];
}

export function getProjectCreatedTimelinePostId(projectId: string) {
  return `project-created-${projectId}`;
}

export function shouldCreateProjectCreatedTimelinePost(
  currentStatus: ProjectStatus | null | undefined,
  nextStatus: ProjectStatus,
  firstPublishedAt?: Date | null,
) {
  return (
    !firstPublishedAt &&
    currentStatus !== "published" &&
    nextStatus === "published"
  );
}

export function buildProjectCreatedTimelinePostValues(
  options: ProjectCreatedTimelinePostOptions,
): typeof timelinePosts.$inferInsert {
  return {
    id: getProjectCreatedTimelinePostId(options.projectId),
    authorUserId: options.authorUserId,
    type: "project_created",
    title: options.title,
    body: options.oneLiner,
    projectId: options.projectId,
    eventId: null,
    questionMeta: null,
    visibility: "public",
    status: "open",
    acceptedCommentId: null,
    isHidden: false,
    createdAt: options.now,
    updatedAt: options.now,
  };
}

async function insertProjectCreatedTimelinePost(
  tx: Tx,
  options: ProjectCreatedTimelinePostOptions,
) {
  await tx
    .insert(timelinePosts)
    .values(buildProjectCreatedTimelinePostValues(options))
    .onConflictDoNothing();
}

export function excludeReferencedProjectScreenshotUrls(
  imageUrls: string[],
  referencedImageUrls: string[],
) {
  const referencedSet = new Set(referencedImageUrls);

  return mergeProjectScreenshotUrls(imageUrls).filter(
    (imageUrl) => !referencedSet.has(imageUrl),
  );
}

export function buildProjectScreenshotMutationPlan(options: {
  currentImageUrls: string[];
  keptImageUrls: string[];
  stagedImageUrls?: string[];
  uploadedImageUrls?: string[];
}) {
  const nextImageUrls = mergeProjectScreenshotUrls(
    options.keptImageUrls,
    options.stagedImageUrls ?? [],
    options.uploadedImageUrls ?? [],
  );
  const nextImageUrlSet = new Set(nextImageUrls);
  const removedImageUrls = options.currentImageUrls.filter(
    (imageUrl) => !nextImageUrlSet.has(imageUrl),
  );

  return {
    nextImageUrls,
    removedImageUrls,
  };
}

async function cleanupUnreferencedProjectScreenshotFiles(imageUrls: string[]) {
  const uniqueUrls = mergeProjectScreenshotUrls(imageUrls);

  if (uniqueUrls.length === 0) {
    return;
  }

  const referencedImageUrls =
    await listReferencedProjectScreenshotUrls(uniqueUrls);
  const deletableImageUrls = excludeReferencedProjectScreenshotUrls(
    uniqueUrls,
    referencedImageUrls,
  );

  if (deletableImageUrls.length === 0) {
    return;
  }

  await deleteProjectScreenshotFiles(deletableImageUrls);
}

export type ProjectView = {
  id: string;
  ownerId: string;
  ownerName: string | null;
  ownerAvatarUrl: string | null;
  title: string;
  oneLiner: string;
  problemStatement: string;
  projectStage: ProjectStage | null;
  helpTypes: ProjectHelpType[];
  helpRequest: string;
  highlights: string[];
  nextMilestone: string;
  feedbackRequest: string;
  backgroundNote: string;
  publicUrl?: string;
  repoUrl?: string;
  demoUrl?: string;
  tags: string[];
  images: string[];
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
};

function toProjectView(
  project: typeof projects.$inferSelect,
  owner: typeof users.$inferSelect | undefined,
  tagNames: string[],
  imageUrls: string[],
): ProjectView {
  return {
    id: project.id,
    ownerId: project.ownerUserId,
    ownerName: owner?.displayName ?? null,
    ownerAvatarUrl: owner?.avatarUrl ?? null,
    title: project.title,
    oneLiner: project.summary,
    problemStatement: project.problemStatement,
    projectStage: project.projectStage,
    helpTypes: project.helpTypes,
    helpRequest: project.helpRequest,
    highlights: project.highlights,
    nextMilestone: project.nextMilestone,
    feedbackRequest: project.feedbackRequest,
    backgroundNote: project.description,
    publicUrl: project.publicUrl ?? undefined,
    repoUrl: project.repoUrl ?? undefined,
    demoUrl: project.demoUrl ?? undefined,
    tags: tagNames,
    images: imageUrls,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

async function enrichProjects(projectRows: (typeof projects.$inferSelect)[]) {
  if (projectRows.length === 0) {
    return [];
  }

  const db = getDb();
  const projectIds = projectRows.map((project) => project.id);
  const ownerIds = [
    ...new Set(projectRows.map((project) => project.ownerUserId)),
  ];

  const [ownerRows, tagRows, screenshotRows] = await Promise.all([
    db.select().from(users).where(inArray(users.id, ownerIds)),
    db
      .select({
        projectId: projectTags.projectId,
        name: tags.name,
      })
      .from(projectTags)
      .innerJoin(tags, eq(projectTags.tagId, tags.id))
      .where(inArray(projectTags.projectId, projectIds)),
    db
      .select({
        projectId: projectScreenshots.projectId,
        imageUrl: projectScreenshots.imageUrl,
      })
      .from(projectScreenshots)
      .where(inArray(projectScreenshots.projectId, projectIds))
      .orderBy(projectScreenshots.sortOrder, projectScreenshots.createdAt),
  ]);

  const ownerMap = new Map(ownerRows.map((owner) => [owner.id, owner]));
  const tagsByProject = new Map<string, string[]>();
  const imagesByProject = new Map<string, string[]>();

  for (const row of tagRows) {
    const current = tagsByProject.get(row.projectId) ?? [];
    current.push(row.name);
    tagsByProject.set(row.projectId, current);
  }

  for (const row of screenshotRows) {
    const current = imagesByProject.get(row.projectId) ?? [];
    current.push(row.imageUrl);
    imagesByProject.set(row.projectId, current);
  }

  return projectRows.map((project) =>
    toProjectView(
      project,
      ownerMap.get(project.ownerUserId),
      tagsByProject.get(project.id) ?? [],
      imagesByProject.get(project.id) ?? [],
    ),
  );
}

export async function getProjectById(projectId: string) {
  const db = getDb();
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);

  return project ?? null;
}

export async function getProjectViewById(projectId: string) {
  const project = await getProjectById(projectId);

  if (!project) {
    return null;
  }

  const [view] = await enrichProjects([project]);
  return view ?? null;
}

export async function listProjects(options: ListProjectsOptions = {}) {
  const db = getDb();
  const conditions = [];

  if (options.ownerUserId) {
    conditions.push(eq(projects.ownerUserId, options.ownerUserId));
  }

  if (options.statuses?.length) {
    const status = inArray(projects.status, options.statuses);
    conditions.push(
      options.includeDraftsFor
        ? or(
            status,
            and(
              eq(projects.status, "draft"),
              eq(projects.ownerUserId, options.includeDraftsFor),
            ),
          )
        : status,
    );
  }
  if (options.tag) {
    conditions.push(
      inArray(
        projects.id,
        db
          .select({ id: projectTags.projectId })
          .from(projectTags)
          .innerJoin(tags, eq(tags.id, projectTags.tagId))
          .where(sql`lower(${tags.name})=lower(${options.tag})`),
      ),
    );
  }
  if (options.eventId) {
    conditions.push(
      inArray(
        projects.id,
        db
          .select({ id: projectEvents.projectId })
          .from(projectEvents)
          .innerJoin(events, eq(events.id, projectEvents.eventId))
          .where(
            and(eq(events.status, "published"), eq(events.id, options.eventId)),
          ),
      ),
    );
  }
  if (options.search) {
    const query = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(projects.title, query),
        ilike(projects.summary, query),
        ilike(projects.problemStatement, query),
        ilike(projects.helpRequest, query),
      ),
    );
  }

  const sort =
    options.sort === "new_desc"
      ? projects.createdAt
      : options.sort === "support_desc"
        ? sql`(select coalesce(sum(amount_jpy),0) from ${supportRecords} where project_id=${projects.id} and status='confirmed')`
        : options.sort === "cheer_desc"
          ? sql`(select count(*) from ${reactions} where target_type='project' and target_id=${projects.id})`
          : options.sort === "review_desc"
            ? sql`(select count(*) from ${reviews} where project_id=${projects.id})`
            : projects.updatedAt;
  const rows = await db
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(desc(sort), desc(projects.updatedAt), projects.id)
    .limit(options.limit ?? Number.MAX_SAFE_INTEGER)
    .offset(options.offset ?? 0);
  return enrichProjects(rows);
}

export async function projectDirectory(
  params: URLSearchParams,
  userId?: string,
) {
  const query = params.get("q")?.trim() ?? "";
  const tag = params.get("tag")?.trim() ?? "";
  const eventId = params.get("eventId") ?? "";
  const requested = params.get("sort") ?? "";
  const sort = [
    "new_desc",
    "support_desc",
    "cheer_desc",
    "review_desc",
  ].includes(requested)
    ? requested
    : "updated_desc";
  const page = Math.min(
    100000,
    Math.max(1, Math.floor(Number(params.get("page")) || 1)),
  );
  const rows = await listProjects({
    statuses: ["published"],
    includeDraftsFor: userId,
    search: query,
    tag,
    eventId,
    sort,
    offset: (page - 1) * 20,
    limit: 21,
  });
  return {
    query,
    tag,
    eventId,
    sort,
    page,
    hasNext: rows.length > 20,
    projects: rows.slice(0, 20),
  };
}

export async function createProject(
  ownerUserId: string,
  input: CreateProjectInput,
  options: ProjectAssetOptions,
) {
  const db = getDb();
  const projectId = options.projectId ?? crypto.randomUUID();
  const now = new Date();
  const uploadedImageUrls = await saveProjectScreenshotFiles(
    options.uploaderUserId,
    projectId,
    options.screenshotFiles ?? [],
  );
  const stagedImageUrls = options.stagedImageUrls ?? [];
  const nextImageUrls = mergeProjectScreenshotUrls(
    stagedImageUrls,
    uploadedImageUrls,
  );

  try {
    await db.transaction(async (tx) => {
      await tx.insert(projects).values({
        id: projectId,
        ownerUserId,
        title: input.title,
        summary: input.oneLiner,
        problemStatement: input.problemStatement ?? "",
        projectStage: input.projectStage ?? null,
        helpTypes: input.helpTypes,
        helpRequest: input.helpRequest ?? "",
        highlights: input.highlights,
        nextMilestone: input.nextMilestone ?? "",
        feedbackRequest: input.feedbackRequest ?? "",
        description: input.backgroundNote ?? "",
        publicUrl: input.publicUrl ?? null,
        repoUrl: input.repoUrl ?? null,
        demoUrl: input.demoUrl ?? null,
        status: input.status,
        firstPublishedAt: input.status === "published" ? now : null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(projectMembers).values({
        projectId,
        userId: ownerUserId,
        memberRole: "owner",
        joinedAt: now,
      });

      await replaceProjectEvents(tx, projectId, input.eventIds);
      await syncProjectTags(tx, projectId, input.tags, now);
      await syncProjectScreenshots(tx, projectId, nextImageUrls, now);

      if (shouldCreateProjectCreatedTimelinePost(null, input.status)) {
        await insertProjectCreatedTimelinePost(tx, {
          authorUserId: ownerUserId,
          now,
          projectId,
          title: input.title,
          oneLiner: input.oneLiner,
        });
      }
    });
  } catch (error) {
    await cleanupUnreferencedProjectScreenshotFiles([
      ...stagedImageUrls,
      ...uploadedImageUrls,
    ]);
    throw error;
  }

  return getProjectViewById(projectId);
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectInput,
  options: ProjectAssetOptions,
) {
  const db = getDb();
  const now = new Date();
  const currentProject = await getProjectViewById(projectId);

  if (!currentProject) {
    return null;
  }

  const updateValues: Partial<typeof projects.$inferInsert> = {
    updatedAt: now,
  };
  const keptImageUrls = options.keptImageUrls ?? currentProject.images;
  const uploadedImageUrls = await saveProjectScreenshotFiles(
    options.uploaderUserId,
    projectId,
    options.screenshotFiles ?? [],
  );
  const stagedImageUrls = options.stagedImageUrls ?? [];
  const { nextImageUrls, removedImageUrls } =
    buildProjectScreenshotMutationPlan({
      currentImageUrls: currentProject.images,
      keptImageUrls,
      stagedImageUrls,
      uploadedImageUrls,
    });
  if (input.title !== undefined) {
    updateValues.title = input.title;
  }

  if (input.oneLiner !== undefined) {
    updateValues.summary = input.oneLiner;
  }

  if (input.problemStatement !== undefined) {
    updateValues.problemStatement = input.problemStatement ?? "";
  }

  if ("projectStage" in input) {
    updateValues.projectStage = input.projectStage ?? null;
  }

  if (input.helpTypes !== undefined) {
    updateValues.helpTypes = input.helpTypes;
  }

  if (input.helpRequest !== undefined) {
    updateValues.helpRequest = input.helpRequest ?? "";
  }

  if (input.highlights !== undefined) {
    updateValues.highlights = input.highlights;
  }

  if (input.nextMilestone !== undefined) {
    updateValues.nextMilestone = input.nextMilestone ?? "";
  }

  if (input.feedbackRequest !== undefined) {
    updateValues.feedbackRequest = input.feedbackRequest ?? "";
  }

  if (input.backgroundNote !== undefined) {
    updateValues.description = input.backgroundNote ?? "";
  }

  if ("publicUrl" in input) {
    updateValues.publicUrl = input.publicUrl ?? null;
  }

  if ("repoUrl" in input) {
    updateValues.repoUrl = input.repoUrl ?? null;
  }

  if ("demoUrl" in input) {
    updateValues.demoUrl = input.demoUrl ?? null;
  }

  if (input.status !== undefined) {
    updateValues.status = input.status;
  }

  try {
    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({
          status: projects.status,
          firstPublishedAt: projects.firstPublishedAt,
        })
        .from(projects)
        .where(eq(projects.id, projectId))
        .for("update");
      if (!locked) throw new Error("作品が見つかりません。");
      const firstPublication = shouldCreateProjectCreatedTimelinePost(
        locked.status,
        input.status,
        locked.firstPublishedAt,
      );
      if (
        firstPublication ||
        (locked.status === "published" && !locked.firstPublishedAt)
      )
        updateValues.firstPublishedAt = now;
      await tx
        .update(projects)
        .set(updateValues)
        .where(eq(projects.id, projectId));
      await replaceProjectEvents(tx, projectId, input.eventIds);

      if (input.tags !== undefined) {
        await tx
          .delete(projectTags)
          .where(eq(projectTags.projectId, projectId));
        await syncProjectTags(tx, projectId, input.tags, now);
      }

      await syncProjectScreenshots(tx, projectId, nextImageUrls, now);

      if (firstPublication) {
        await insertProjectCreatedTimelinePost(tx, {
          authorUserId: currentProject.ownerId,
          now,
          projectId,
          title: input.title,
          oneLiner: input.oneLiner,
        });
      }
      if (input.status === "published") {
        // 下書きの内容を公開コピーに書き込まない。再公開では過去の反応と作成時刻を維持する。
        await tx
          .update(timelinePosts)
          .set({ title: input.title, body: input.oneLiner, updatedAt: now })
          .where(
            and(
              eq(timelinePosts.type, "project_created"),
              eq(timelinePosts.projectId, projectId),
            ),
          );
      }
    });
  } catch (error) {
    await cleanupUnreferencedProjectScreenshotFiles([
      ...stagedImageUrls,
      ...uploadedImageUrls,
    ]);
    throw error;
  }

  await deleteProjectScreenshotFiles(removedImageUrls);

  return getProjectViewById(projectId);
}

async function syncProjectTags(
  tx: Tx,
  projectId: string,
  names: string[],
  now: Date,
) {
  if (names.length === 0) {
    return;
  }

  await tx
    .insert(tags)
    .values(
      names.map((name) => ({
        id: crypto.randomUUID(),
        name,
        createdAt: now,
      })),
    )
    .onConflictDoNothing();

  const persistedTags = await tx
    .select()
    .from(tags)
    .where(inArray(tags.name, names));

  if (persistedTags.length === 0) {
    return;
  }

  await tx
    .insert(projectTags)
    .values(
      persistedTags.map((tag: { id: string }) => ({
        projectId,
        tagId: tag.id,
      })),
    )
    .onConflictDoNothing();
}

async function syncProjectScreenshots(
  tx: Tx,
  projectId: string,
  imageUrls: string[],
  now: Date,
) {
  await tx
    .delete(projectScreenshots)
    .where(eq(projectScreenshots.projectId, projectId));

  if (imageUrls.length === 0) {
    return;
  }

  await tx.insert(projectScreenshots).values(
    imageUrls.map((imageUrl, index) => ({
      id: crypto.randomUUID(),
      projectId,
      imageUrl,
      sortOrder: index,
      createdAt: now,
    })),
  );
}

export async function listProjectMembers(projectId: string) {
  const db = getDb();

  return db
    .select()
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));
}

export async function isProjectOwner(projectId: string, userId: string) {
  const project = await getProjectById(projectId);
  return project?.ownerUserId === userId;
}

export async function isProjectMember(projectId: string, userId: string) {
  const [member] = await getDb()
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), memberCondition(userId)));
  return Boolean(member);
}
