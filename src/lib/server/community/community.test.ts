import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { and, eq } from "drizzle-orm";
import * as schema from "../db/schema";
import {
  createProjectInputSchema,
  updateHelpWantedInputSchema,
  updateEventInputSchema,
} from "$lib/shared/domain";
import { DEFAULT_NOTIFICATION_RULES } from "$lib/shared/settings";
import {
  createProject,
  updateProject,
  projectDirectory,
  getProjectCreatedTimelinePostId,
} from "../repositories/projects";
import {
  createTimelinePost,
  listTimelinePosts,
  getTimelinePostViewById,
  addReaction,
  createComment,
  listCommentsForTarget,
  solveTimelinePost,
} from "../repositories/timeline";
import {
  projectEventChoices,
  listProjectChoices,
  listTags,
} from "../repositories/discovery";
import {
  unreadMessages,
  openConversation,
  sendMessage,
  listUserConversations,
  readConversation,
  listMessagesForConversation,
} from "../repositories/conversations";
import { projectPage } from "./project-page";
import { activityStats, streak } from "./activity";
import { announce, saveEvent, notices } from "./events";
import {
  changeOpening,
  collaboration,
  createOpening,
  requestJoin,
  decideJoin,
} from "./collaboration";
import {
  addSupportLink,
  createSupport,
  decideSupport,
  supportPanel,
} from "./support";
import {
  listNotifications,
  markNotification,
  unreadNotifications,
  preferences,
} from "./notifications";
import {
  createGoal,
  completeGoal,
  cheer,
  roadmap,
  publishUpdate,
} from "./roadmap";
import { setFollow, saveReview, projectReviews } from "./social";
import { allowPosting } from "./limits";
import { deliver } from "./outbox";

vi.mock("$lib/server/db", () => ({ getDb: () => db }));
const pg = new PGlite();
const db = drizzle(pg, { schema });
const asset = { uploaderUserId: "owner" };
const input = (name: string, status: "draft" | "published" = "published") =>
  createProjectInputSchema.parse({
    title: name,
    oneLiner: "概要 " + name,
    status,
    tags: ["Svelte"],
  });
const eventData = {
  title: "開発会",
  description: "みんなで開発する日",
  startAt: "2026-01-01T10:00:00+09:00",
  endAt: "2026-01-01T16:00:00+09:00",
  status: "published" as const,
};
async function project(id: string) {
  await createProject("owner", input(id), { ...asset, projectId: id });
}
async function countUser(userId: string) {
  return db.$count(
    schema.notifications,
    eq(schema.notifications.userId, userId),
  );
}

beforeAll(async () => {
  const dir = "drizzle/migrations/";
  for (const name of readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    if (name.startsWith("0004")) {
      await pg.exec(`insert into users(id,email,display_name) values ('old','old@example.test','旧利用者');
      insert into projects(id,owner_user_id,title,summary,description,status) values ('legacy','old','既存','概要','','published');
      insert into conversations(id,type,project_id) values ('legacy-chat','project','legacy');`);
    }
    await pg.exec(readFileSync(dir + name, "utf8"));
  }
  await db.insert(schema.users).values(
    ["owner", "member", "other", "admin", "quiet", "supporter"].map((id) => ({
      id,
      email: id + "@example.test",
      displayName: id,
      emailVerified: true,
      role: id === "admin" ? ("admin" as const) : ("user" as const),
    })),
  );
}, 30000);
afterAll(async () => {
  await pg.close();
});

describe("公開・非公開と検索", () => {
  it("移行前の作品と会話を引き継ぎ、再公開で初回投稿を作らない", async () => {
    const options = { uploaderUserId: "old" };
    await updateProject("legacy", input("旧", "draft"), options);
    await updateProject("legacy", input("旧"), options);
    expect(await getTimelinePostViewById("project-created-legacy")).toBeNull();
    expect(
      (await openConversation("old", { type: "project", projectId: "legacy" }))
        .id,
    ).toBe("legacy-chat");
  });
  it("未指定時・イベント非公開中は関連を保持し、明示解除を反映する", async () => {
    const event = await saveEvent("admin", eventData);
    await createProject(
      "owner",
      { ...input("イベント作品"), eventIds: [event.id] },
      { ...asset, projectId: "linked" },
    );
    await updateProject("linked", input("変更"), asset);
    expect(await projectEventChoices("linked")).toHaveLength(1);
    await saveEvent("admin", { status: "draft" }, event.id);
    await updateProject("linked", { ...input("変更2"), eventIds: [] }, asset);
    expect(await projectEventChoices("linked")).toHaveLength(0);
    await saveEvent("admin", { status: "published" }, event.id);
    expect(await projectEventChoices("linked")).toHaveLength(1);
    expect(
      (await listTimelinePosts({ scope: "event", scopeId: event.id })).map(
        (p) => p.project?.id,
      ),
    ).toContain("linked");
    await updateProject("linked", { ...input("変更3"), eventIds: [] }, asset);
    expect(await projectEventChoices("linked")).toHaveLength(0);
  });
  it("下書きでは自動投稿を全経路で隠し、再公開で元の投稿と反応を引き継ぐ", async () => {
    const projectId = "visible",
      id = getProjectCreatedTimelinePostId(projectId);
    await project(projectId);
    const first = await getTimelinePostViewById(id);
    await createComment("member", {
      targetType: "timeline_post",
      targetId: id,
      body: "すごい！",
    });
    await addReaction("member", "timeline_post", id, "like");
    await setFollow("member", "project", projectId, true);
    await updateProject(projectId, input("非公開のタイトル", "draft"), asset);
    expect(await getTimelinePostViewById(id)).toBeNull();
    for (const options of [
      {},
      { authorUserId: "owner" },
      { scope: "following" as const, viewerUserId: "member" },
    ]) {
      expect((await listTimelinePosts(options)).some((p) => p.id === id)).toBe(
        false,
      );
    }
    await expect(
      createComment("other", {
        targetType: "timeline_post",
        targetId: id,
        body: "不可",
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      listCommentsForTarget("timeline_post", id),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      addReaction("other", "timeline_post", id, "fire"),
    ).rejects.toMatchObject({ status: 404 });
    await updateProject(projectId, input("再公開タイトル"), asset);
    const post = await getTimelinePostViewById(id, "member");
    expect(post).toMatchObject({
      title: "再公開タイトル",
      body: "概要 再公開タイトル",
      createdAt: first?.createdAt,
      commentCount: 1,
    });
    expect(post?.reactions.find((r) => r.kind === "like")?.reactedByMe).toBe(
      true,
    );
    expect(
      await listTimelinePosts({ scope: "project", scopeId: projectId }),
    ).toHaveLength(1);
  });
  it("公開作品のタグ件数・絞り込み・時刻が同じ投稿のページ送り", async () => {
    await createProject(
      "owner",
      { ...input("試作"), tags: ["Sample"] },
      { ...asset, projectId: "tagged" },
    );
    await createProject(
      "owner",
      { ...input("非公開", "draft"), tags: ["sample", "secret"] },
      { ...asset, projectId: "draft" },
    );
    const tags = await listTags();
    expect(tags).toContainEqual({ name: "Sample", count: 1 });
    expect(tags.some((t) => t.name === "secret")).toBe(false);
    expect(
      (await projectDirectory(new URLSearchParams("tag=sample"))).projects.map(
        (p) => p.id,
      ),
    ).toEqual(["tagged"]);
    expect(
      (await projectDirectory(new URLSearchParams("tag=missing"))).projects,
    ).toEqual([]);
    const date = new Date("2022-01-01");
    for (const id of ["a", "b", "c"])
      await db.insert(schema.timelinePosts).values({
        id,
        authorUserId: "member",
        projectId: "tagged",
        type: "progress",
        createdAt: date,
      });
    const rows = await listTimelinePosts({
      scope: "project",
      scopeId: "tagged",
      cursor: "c",
      limit: 1,
    });
    expect(rows.map((p) => p.id)).toEqual(["b"]);
  });
});

describe("共同開発と会話", () => {
  it("募集の終了と内容の編集で未指定項目を初期化しない", async () => {
    const projectId = "opening";
    await project(projectId);
    const job = await createOpening("owner", {
      projectId,
      title: "デザイン",
      detail: "画面を一緒に作る",
      skills: ["Svelte"],
      status: "open",
    });
    await changeOpening(
      "owner",
      job.id,
      updateHelpWantedInputSchema.parse({ status: "closed" }),
    );
    await changeOpening(
      "owner",
      job.id,
      updateHelpWantedInputSchema.parse({ title: "画面制作" }),
    );
    expect((await collaboration(projectId)).openings[0]).toMatchObject({
      title: "画面制作",
      status: "closed",
      skills: ["Svelte"],
    });
    await expect(
      requestJoin("other", { projectId, message: "参加希望" }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it("申請中の投稿を拒否し、承認後は候補・投稿・会話が一致する", async () => {
    const projectId = "team";
    await project(projectId);
    const chat = await openConversation("owner", {
      type: "project",
      projectId,
    });
    await createOpening("owner", {
      projectId,
      title: "募集",
      detail: "UI改善",
      skills: [],
      status: "open",
    });
    const request = await requestJoin("member", {
      projectId,
      message: "参加希望",
    });
    const post = { projectId, type: "progress" as const, body: "進捗です" };
    await expect(createTimelinePost("member", post)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      decideJoin("other", request.id, "approved"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      listMessagesForConversation("member", chat.id),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      (await listProjectChoices("member")).some((p) => p.id === projectId),
    ).toBe(false);
    await decideJoin("owner", request.id, "approved");
    expect(
      (await listProjectChoices("member")).some((p) => p.id === projectId),
    ).toBe(true);
    expect((await createTimelinePost("member", post)).project?.id).toBe(
      projectId,
    );
    await publishUpdate("member", projectId, {
      title: "公開",
      body: "開発しました",
    });
    expect(
      (await listTimelinePosts({ scope: "project", scopeId: projectId })).some(
        (p) => p.type === "project_update",
      ),
    ).toBe(true);
    expect((await activityStats({ userId: "member" })).badges).toContain(
      "初コラボ",
    );
    expect(
      (await openConversation("member", { type: "project", projectId })).id,
    ).toBe(chat.id);
    await sendMessage("member", chat.id, "参加しました");
    expect(
      (await listMessagesForConversation("owner", chat.id)).messages,
    ).toHaveLength(1);
    await expect(
      sendMessage("other", chat.id, "参加できない"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      addSupportLink("member", {
        projectId,
        kind: "外部",
        url: "https://example.test",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("DMは同じ二人で再利用し、第三者の閲覧・既読を防ぐ", async () => {
    const { id } = await openConversation("member", {
      type: "direct",
      userId: "other",
    });
    expect(
      await openConversation("other", { type: "direct", userId: "member" }),
    ).toEqual({ id });
    const message = await sendMessage("other", id, "最初");
    await sendMessage("other", id, "次");
    await expect(
      listMessagesForConversation("owner", id),
    ).rejects.toMatchObject({ status: 403 });
    await expect(readConversation("owner", id)).rejects.toMatchObject({
      status: 403,
    });
    await readConversation("member", id, message.id);
    expect(
      (await listUserConversations("member")).find((c) => c.id === id),
    ).toMatchObject({ unread: 1, lastMessage: "次" });
    expect(await unreadMessages("member")).toBe(1);
    await readConversation("member", id);
    expect(await unreadMessages("member")).toBe(0);
    await readConversation("member", id, message.id);
    expect(
      (await listUserConversations("member")).find((c) => c.id === id)?.unread,
    ).toBe(0);
  });
});

describe("支援・応援・レビュー", () => {
  it("本人の取消とオーナーの却下・確定を区別し、確定分だけを集計する", async () => {
    const projectId = "support";
    await project(projectId);
    const input = {
      projectId,
      amountJpy: 1200,
      externalReference: "secret-number",
    };
    const first = await createSupport("supporter", input);
    expect((await supportPanel(projectId, "other")).records).toEqual([]);
    await expect(
      decideSupport("other", first.id, "confirmed"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      decideSupport("owner", first.id, "cancelled"),
    ).rejects.toMatchObject({ status: 403 });
    await decideSupport("supporter", first.id, "cancelled");
    const second = await createSupport("supporter", input);
    await decideSupport("owner", second.id, "rejected");
    const third = await createSupport("supporter", input);
    await decideSupport("owner", third.id, "confirmed");
    await expect(
      decideSupport("owner", third.id, "confirmed"),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      decideSupport("supporter", third.id, "cancelled"),
    ).rejects.toMatchObject({ status: 409 });
    const panel = await supportPanel(projectId);
    expect(panel.records).toHaveLength(1);
    expect(panel.total).toBe(1200);
    expect(JSON.stringify(panel)).not.toContain("secret-number");
    expect(
      (await projectDirectory(new URLSearchParams("sort=support_desc")))
        .projects[0].id,
    ).toBe(projectId);
    expect(
      await db.$count(
        schema.auditLogs,
        eq(schema.auditLogs.targetId, third.id),
      ),
    ).toBe(2);
  });
  it("応援は一人一回、達成通知・自動投稿は一度だけ", async () => {
    const projectId = "goals";
    await project(projectId);
    const goal = await createGoal("owner", projectId, { title: "目標" });
    await cheer("other", goal.id);
    await cheer("other", goal.id);
    expect((await roadmap(projectId, "other"))[0]).toMatchObject({
      cheered: true,
      count: 1,
      status: "open",
    });
    const before = await countUser("other");
    await expect(completeGoal("other", goal.id)).rejects.toMatchObject({
      status: 403,
    });
    await completeGoal("owner", goal.id);
    expect(await countUser("other")).toBe(before + 1);
    await expect(completeGoal("owner", goal.id)).rejects.toMatchObject({
      status: 409,
    });
    await expect(cheer("member", goal.id)).rejects.toMatchObject({
      status: 409,
    });
    await addReaction("other", "timeline_post", "goal-" + goal.id, "clap");
  });
  it("レビューを一人一件で更新し、相談のベスト回答をバッジに反映", async () => {
    const projectId = "rating";
    await project(projectId);
    for (const rating of [3, 5])
      await saveReview("other", { projectId, rating, body: "使いました" });
    expect((await projectReviews(projectId)).map((r) => r.rating)).toEqual([5]);
    const post = await createTimelinePost("owner", {
      type: "question",
      body: "相談",
      title: "質問",
      questionMeta: {
        situation: "開発中",
        problem: "エラー",
        tried: "検証",
        environment: "PC",
      },
    });
    const comment = await createComment("other", {
      targetType: "timeline_post",
      targetId: post.id,
      body: "回答",
    });
    await solveTimelinePost(post.id, "owner", comment.id);
    expect((await activityStats({ userId: "other" })).badges).toContain(
      "初ベスト回答",
    );
  });
});

describe("運営・配信と継続記録", () => {
  it("運営権限と配信先、既読の本人制限を守る", async () => {
    await expect(saveEvent("member", eventData)).rejects.toMatchObject({
      status: 403,
    });
    const event = await saveEvent("admin", eventData);
    await createProject(
      "owner",
      { ...input("参加作品"), eventIds: [event.id] },
      { ...asset, projectId: "announced" },
    );
    const edited = await saveEvent(
      "admin",
      updateEventInputSchema.parse({ title: "変更後" }),
      event.id,
    );
    expect(edited.status).toBe("published");
    const before = await countUser("other");
    const notice = await announce("admin", {
      targetType: "event",
      eventId: event.id,
      title: "イベント限定",
      body: "詳細です",
    });
    expect(await countUser("other")).toBe(before);
    expect(await notices()).toHaveLength(0);
    expect((await notices(event.id))[0].id).toBe(notice.id);
    const [notification] = await db
      .select()
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.type, "announcement"),
          eq(schema.notifications.userId, "owner"),
        ),
      );
    await expect(
      markNotification("other", notification.id),
    ).rejects.toMatchObject({ status: 404 });
    const total = await unreadNotifications("owner");
    await markNotification("owner", notification.id);
    expect(await unreadNotifications("owner")).toBe(total - 1);
    await saveEvent("admin", { status: "draft" }, event.id);
    expect(await notices(event.id)).toHaveLength(0);
  });
  it("旧設定の一部が欠けても配信停止の選択を保持する", () => {
    const previous = { message: { email: false }, comment: { inApp: false } };
    expect(preferences(previous, "message")).toEqual({
      email: false,
      inApp: true,
    });
    expect(preferences(previous, "comment")).toEqual({
      email: true,
      inApp: false,
    });
    expect(preferences(previous, "reaction")).toEqual(
      DEFAULT_NOTIFICATION_RULES.reaction,
    );
  });
  it("更新の通知を開く時点で同時刻の投稿も含めて対象ページを特定する", async () => {
    const projectId = "history";
    await project(projectId);
    const update = (id: string) => ({
      id,
      projectId,
      authorUserId: "owner",
      title: id,
      body: "更新内容",
      publishedAt: new Date("2026-01-01T00:00:00Z"),
    });
    const id = "history-99";
    await db.insert(schema.updates).values(update(id));
    await createComment("other", {
      targetType: "update",
      targetId: id,
      body: "返信",
    });
    await addReaction("member", "update", id, "like");
    const { items } = await listNotifications("owner");
    const links = items.filter((n) => n.href.endsWith("#update-" + id));
    expect(links).toHaveLength(2);
    const url = new URL(links[0].href, "https://example.test");
    expect(links[1].href).toBe(links[0].href);
    expect(url.pathname).toBe("/projects/history");
    const open = () => projectPage(projectId, "owner", true, url.searchParams);
    expect((await open()).page).toBe(1);
    await db
      .insert(schema.updates)
      .values(Array.from({ length: 20 }, (_, i) => update("history-" + i)));
    const next = await open();
    expect(next.page).toBe(2);
    expect(next.changes.map((row) => row.id)).toEqual([id]);
    expect(
      (await projectPage("legacy", "old", true, url.searchParams)).changes,
    ).toEqual([]);
    expect(
      (
        await projectPage(
          projectId,
          undefined,
          false,
          new URLSearchParams("tab=updates&page=1"),
        )
      ).changes,
    ).toHaveLength(20);
  });
  it("通知設定を適用し、メール再試行時も同じ送信キーを使う", async () => {
    await db.insert(schema.notificationSettings).values({
      userId: "quiet",
      rules: {
        ...DEFAULT_NOTIFICATION_RULES,
        message: { email: false, inApp: false },
      },
    });
    const thread = await openConversation("owner", {
      type: "direct",
      userId: "quiet",
    });
    await sendMessage("owner", thread.id, "本文は通知しない");
    expect(await countUser("quiet")).toBe(0);
    expect(
      await db.$count(
        schema.emailOutbox,
        eq(schema.emailOutbox.recipientUserId, "quiet"),
      ),
    ).toBe(0);
    await db.update(schema.emailOutbox).set({ status: "sent" });
    await sendMessage("quiet", thread.id, "秘密の本文");
    const config = {
      key: "test",
      from: "test@example.test",
      origin: "https://example.test",
    };
    const keys: string[] = [];
    const send: typeof fetch = async (_, init) => {
      keys.push(new Headers(init?.headers).get("Idempotency-Key")!);
      expect(JSON.parse(String(init?.body))).toMatchObject({
        subject: "[Growth Hack] 新着メッセージ",
        text: expect.stringContaining(
          "https://example.test/settings?section=notifications#notifications",
        ),
      });
      expect(String(init?.body)).not.toContain("秘密の本文");
      return new Response("{}", { status: keys.length === 1 ? 503 : 200 });
    };
    expect((await deliver(1, config, send)).retry).toBe(1);
    await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(0) });
    expect((await deliver(1, config, send)).sent).toBe(1);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect((await deliver(1, config, send)).sent).toBe(0);
  });
  it("メールを待機列に入れた後に配信停止した宛先には送らない", async () => {
    await db.update(schema.emailOutbox).set({ status: "sent" });
    const thread = await openConversation("owner", {
      type: "direct",
      userId: "supporter",
    });
    await sendMessage("owner", thread.id, "通知前の設定変更");
    await db.insert(schema.notificationSettings).values({
      userId: "supporter",
      rules: {
        ...DEFAULT_NOTIFICATION_RULES,
        message: { email: false, inApp: true },
      },
    });
    const send = vi.fn<typeof fetch>();
    const result = await deliver(
      1,
      {
        key: "test",
        from: "test@example.test",
        origin: "https://example.test",
      },
      send,
    );
    expect(result.failed).toBe(1);
    expect(send).not.toHaveBeenCalled();
  });
  it("進捗10回と7日・30日連続のバッジを付与し、非表示の投稿は数えない", async () => {
    const userId = "supporter";
    await db.insert(schema.timelinePosts).values(
      Array.from({ length: 31 }, (_, i) => ({
        id: "badge-" + i,
        authorUserId: userId,
        type: "progress" as const,
        body: "進捗",
        createdAt: new Date(Date.UTC(2024, 0, i + 1, 15)),
        isHidden: i === 30,
      })),
    );
    const stats = await activityStats({ userId });
    expect(stats.longest).toBe(30);
    expect(stats.badges).toEqual(
      expect.arrayContaining(["進捗10回", "7日連続", "30日連続"]),
    );
    expect((await activityStats({ userId: "owner" })).badges).toContain(
      "初めての作品",
    );
  });
  it("日本時間で日付を区切り、連続日数と最長記録を区別する", () => {
    const days = {
      "2026-01-01": 2,
      "2026-01-02": 1,
      "2026-01-03": 1,
      "2026-01-06": 1,
    };
    expect(streak(days, new Date("2026-01-06T15:00:00Z"))).toMatchObject({
      longest: 3,
      current: 1,
    });
    expect(streak(days, new Date("2026-01-07T15:00:00Z")).current).toBe(0);
  });
  it("投稿制限はカテゴリ・ユーザー別に1分ごとに更新", async () => {
    expect(await allowPosting("other", "post", 1, 0)).toBe(true);
    expect(await allowPosting("other", "post", 1, 10)).toBe(false);
    expect(await allowPosting("other", "message", 1, 10)).toBe(true);
    expect(await allowPosting("other", "post", 1, 60000)).toBe(true);
  });
});
