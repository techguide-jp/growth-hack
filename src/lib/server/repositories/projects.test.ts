import { describe, expect, it } from "vitest";
import {
  buildProjectCreatedTimelinePostValues,
  buildProjectScreenshotMutationPlan,
  excludeReferencedProjectScreenshotUrls,
  getProjectCreatedTimelinePostId,
  shouldCreateProjectCreatedTimelinePost,
} from "$lib/server/repositories/projects";

describe("project screenshot mutation helpers", () => {
  it("参照中の staged 画像を cleanup 対象から外す", () => {
    expect(
      excludeReferencedProjectScreenshotUrls(
        ["/images/a.webp", "/images/b.webp", "/images/a.webp"],
        ["/images/b.webp"],
      ),
    ).toEqual(["/images/a.webp"]);
  });

  it("staged に回した既存 URL を削除対象に含めない", () => {
    expect(
      buildProjectScreenshotMutationPlan({
        currentImageUrls: ["/images/a.webp", "/images/b.webp"],
        keptImageUrls: ["/images/b.webp"],
        stagedImageUrls: ["/images/a.webp"],
        uploadedImageUrls: ["/images/c.webp"],
      }),
    ).toEqual({
      nextImageUrls: ["/images/b.webp", "/images/a.webp", "/images/c.webp"],
      removedImageUrls: [],
    });
  });

  it("公開タイミングで project_created 投稿を作るか判定する", () => {
    expect(shouldCreateProjectCreatedTimelinePost(null, "published")).toBe(
      true,
    );
    expect(shouldCreateProjectCreatedTimelinePost(null, "draft")).toBe(false);
    expect(shouldCreateProjectCreatedTimelinePost("draft", "published")).toBe(
      true,
    );
    expect(
      shouldCreateProjectCreatedTimelinePost("published", "published"),
    ).toBe(false);
    expect(
      shouldCreateProjectCreatedTimelinePost("archived", "published"),
    ).toBe(true);
  });

  it("公開済みの作品は下書きやアーカイブから戻しても再掲しない", () => {
    expect(
      shouldCreateProjectCreatedTimelinePost("draft", "published", new Date()),
    ).toBe(false);
    expect(
      shouldCreateProjectCreatedTimelinePost(
        "archived",
        "published",
        new Date(),
      ),
    ).toBe(false);
  });

  it("project_created 投稿は固定 ID と既定値で組み立てる", () => {
    const now = new Date("2026-03-08T00:00:00.000Z");

    expect(getProjectCreatedTimelinePostId("p1")).toBe("project-created-p1");
    expect(
      buildProjectCreatedTimelinePostValues({
        authorUserId: "u1",
        now,
        projectId: "p1",
        title: "Growth Hack",
        oneLiner: "継続開発を支援するプラットフォーム",
      }),
    ).toEqual({
      id: "project-created-p1",
      authorUserId: "u1",
      type: "project_created",
      title: "Growth Hack",
      body: "継続開発を支援するプラットフォーム",
      projectId: "p1",
      eventId: null,
      questionMeta: null,
      visibility: "public",
      status: "open",
      acceptedCommentId: null,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    });
  });
});
