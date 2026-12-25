import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, userId: string) {
  if (!process.env.E2E_COOKIES)
    throw new Error("pnpm test:e2e から起動してください。");
  await page.context().clearCookies();
  await page.context().addCookies(JSON.parse(process.env.E2E_COOKIES)[userId]);
  const session = await page.request.get("/api/me");
  expect(await session.json()).toMatchObject({
    user: { id: userId },
    isOnboarded: true,
  });
}
test("ログイン後に主要ページを閲覧できる", async ({ page }) => {
  await login(page, "u1");
  for (const path of [
    "/",
    "/projects",
    "/timeline",
    "/projects/p1",
    "/projects/p1?tab=updates",
    "/projects/p1?tab=roadmap",
    "/projects/p1?tab=help",
    "/projects/p1?tab=support",
    "/settings",
    "/dashboard",
    "/users/u1",
    "/notifications",
    "/messages",
    "/messages/cv1",
    "/events",
    "/admin",
  ]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator("main h1").first(), path).toBeVisible();
    await expect(
      page
        .locator("header")
        .getByRole("link", { name: "Growth Hack", exact: true }),
    ).toBeVisible();
    await expect(page.locator("footer")).toContainText("Growth Hack");
    if (path === "/" || path === "/projects") {
      await expect(page).toHaveTitle(/Growth Hack$/);
    }
  }
});

async function visit(page: Page, path: string) {
  const hydrated = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/presence/ping") &&
      new URL(r.headers().referer).pathname === path.split("?")[0],
    { timeout: 30000 },
  );
  expect((await page.goto(path))?.status(), path).toBe(200);
  expect((await (await hydrated).response())?.ok()).toBeTruthy();
}
test("タグのキーボード・マウス操作、関連イベント保持、検索と共同開発者投稿", async ({
  page,
}) => {
  await login(page, "u1");
  await visit(page, "/projects/p1/edit");
  await expect(
    page.getByRole("checkbox", { name: /Growth Hack Spring/ }),
  ).toBeChecked();
  const input = page.locator("#tags");
  await input.fill("vs");
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(page.locator("input[name=tags]")).toHaveValue(/VSCode/);
  await input.fill("AI");
  await page.getByRole("option", { name: /AI.*1件/ }).click();
  await expect(page.locator("input[name=tags]")).toHaveValue(/AI/);
  await page.getByRole("button", { name: "公開状態のまま保存" }).click();
  await expect(page).toHaveURL(/\/projects\/p1(\?|$)/);
  await expect(
    page.getByRole("link", { name: /Growth Hack Spring/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "#SvelteKit", exact: true }).click();
  await expect(page).toHaveURL(/tag=SvelteKit/);
  await expect(
    page.getByRole("link", { name: "Growth Hack Platform", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "AI Code Assistant", exact: true }),
  ).toHaveCount(0);
  await visit(page, "/timeline");
  await page.getByLabel("関連するプロジェクト").selectOption("p2");
  await page.getByLabel("進捗本文").fill("共同開発の動作確認");
  await page.getByRole("button", { name: "投稿する", exact: true }).click();
  await expect(
    page.getByText("共同開発の動作確認", { exact: true }),
  ).toBeVisible();
  await login(page, "u3");
  await visit(page, "/timeline?scope=project&id=p2");
  await expect(
    page.getByText("共同開発の動作確認", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('select[aria-label="関連するプロジェクト"] option[value=p2]'),
  ).toHaveCount(0);
  const forbidden = await page.request.post("/api/timeline", {
    data: { type: "progress", projectId: "p2", body: "無権限" },
  });
  expect(forbidden.status()).toBe(403);
});
test("支援の記録・受領・通知既読と公開値の確認", async ({ page }) => {
  await login(page, "u3");
  await visit(page, "/projects/p1?tab=support");
  await page.getByLabel("支援額（円）").fill("4321");
  await page
    .getByLabel("取引参照ID", { exact: false })
    .fill("private-reference");
  await page.getByRole("button", { name: "支援を記録" }).click();
  await expect(page.getByText("受領確認を依頼しました。")).toBeVisible();
  await login(page, "u1");
  await visit(page, "/dashboard");
  const record = page
    .locator("article")
    .filter({ hasText: "private-reference" });
  page.once("dialog", (dialog) => dialog.accept());
  await record.getByRole("button", { name: "受領を確定" }).click();
  await expect(record.getByText("受領済み")).toBeVisible();
  await login(page, "u3");
  await visit(page, "/notifications");
  await expect(page.getByText("受領が確認されました。")).toBeVisible();
  await page.getByRole("button", { name: "すべて既読にする" }).click();
  await expect(
    page.locator('header a[href="/notifications"]').first(),
  ).toHaveAccessibleName("通知 未読0件");
  await expect(
    page.getByRole("button", { name: "すべて既読にする" }),
  ).toHaveCount(0);
  await visit(page, "/notifications");
  await expect(page.getByRole("button", { name: "既読にする" })).toHaveCount(0);
  await expect(
    page.getByText("未読はありません", { exact: true }),
  ).toBeVisible();
  await page.context().clearCookies();
  const data = await (
    await page.request.get("/api/projects/p1/support-records")
  ).json();
  expect(data.total).toBe(4321);
  expect(JSON.stringify(data)).not.toContain("private-reference");
});
test("DM送信、一覧と既読、会話と管理権限を検証する", async ({ page }) => {
  await login(page, "u1");
  await visit(page, "/users/u3");
  await page.getByRole("button", { name: "メッセージを送る" }).click();
  await expect(page).toHaveURL(/messages\/cv2/);
  await page.locator("textarea[name=body]").fill("機能の詳細を教えてください");
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await expect(
    page.getByText("機能の詳細を教えてください", { exact: true }),
  ).toBeVisible();
  await login(page, "u2");
  expect(
    (
      await page.request.get("/api/messages/conversations/cv2/messages")
    ).status(),
  ).toBe(403);
  expect(
    (await page.request.post("/api/admin/events", { data: {} })).status(),
  ).toBe(403);
  expect((await page.request.get("/admin")).status()).toBe(403);
  await login(page, "u3");
  await visit(page, "/messages");
  const row = page.getByRole("link", { name: /機能の詳細を教えてください/ });
  await expect(row).toContainText("未読");
  const read = page.waitForResponse((r) => r.url().endsWith("/cv2/read"));
  await row.click();
  expect((await read).ok()).toBeTruthy();
  await expect(
    page.locator('header a[href="/messages"]').first(),
  ).toHaveAccessibleName("メッセージ 未読0件");
  await visit(page, "/messages");
  await expect(row).not.toContainText("未読");
});
test("会員画面のレイアウトとアクセシビリティ", async ({ page }, info) => {
  await login(page, "u1");
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("hydration_mismatch"))
      failures.push(m.text().slice(0, 180));
  });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of [
      "/projects",
      "/timeline",
      "/projects/p1?tab=roadmap",
      "/events/ev1",
      "/dashboard",
      "/users/u1",
      "/messages/cv1",
      "/admin",
      "/settings",
    ]) {
      await visit(page, path);
      if (path === "/projects") await page.locator("summary").first().click();
      if (path === "/admin") await page.getByText("新規イベントを作成").click();
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        emptyButtons: Array.from(document.querySelectorAll("button,a"))
          .filter(
            (b) =>
              b.getBoundingClientRect().width &&
              !b.textContent?.trim() &&
              !b.getAttribute("aria-label") &&
              !b.getAttribute("title") &&
              !b.querySelector("img[alt]"),
          )
          .map((b) => b.outerHTML.slice(0, 150)),
        reactions: new Set(
          Array.from(document.querySelectorAll(".reaction-button"))
            .slice(0, 5)
            .map((el) => Math.round(el.getBoundingClientRect().top)),
        ).size,
      }));
      if (
        problems.overflow ||
        problems.emptyButtons.length ||
        problems.reactions > 1
      )
        failures.push(JSON.stringify({ width, path, problems }));
      await page.screenshot({
        path: info.outputPath(
          width + "-" + path.slice(1).replace(/\W/g, "-") + ".png",
        ),
        animations: "disabled",
      });
    }
  }
  expect(failures).toEqual([]);
});

test("下書きの作成から公開、公開取り下げと再公開までを確認", async ({
  page,
}) => {
  await login(page, "u1");
  await visit(page, "/projects/new");
  await page.locator("#title").fill("継続開発のテスト作品");
  await page
    .locator("#oneLiner")
    .fill("小さなチームで毎日の進捗を共有するツール");
  await page
    .locator("#problemStatement")
    .fill("初めての共同開発で作業の重複を減らすための仕組みです。");
  await page.getByRole("button", { name: /試作中/ }).click();
  await page
    .getByRole("button", { name: /フィードバック/ })
    .first()
    .click();
  await page
    .locator("#helpRequest")
    .fill("進捗を投稿する流れの使いやすさを確認してください。");
  for (const [field, value] of [
    ["highlights", "チームの進捗をグラフ化"],
    ["tags", "開発記録"],
    ["tags", "共有"],
  ]) {
    const element = page.locator("#" + field);
    await element.fill(value);
    await element.press("Enter");
  }
  await page
    .locator("#nextMilestone")
    .fill("スマートフォン向けの表示を調整します。");
  await page
    .locator("#feedbackRequest")
    .fill("一覧で投稿先が迷わず選べるか教えてください。");
  await page.locator("#publicUrl").fill("https://example.test/");
  await page.getByRole("checkbox", { name: /Growth Hack Spring/ }).check();
  await page.getByRole("button", { name: "下書きを作成" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}/);
  const path = new URL(page.url()).pathname;
  const id = path.split("/").at(-1);
  const url = "/api/timeline/project-created-" + id;
  expect((await page.request.get(url)).status()).toBe(404);
  await visit(page, path + "/edit");
  await page.getByRole("button", { name: "公開する", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + "(?:\\?|$)"));
  const first = (await (await page.request.get(url)).json()).post;
  expect(first.title).toBe("継続開発のテスト作品");
  await visit(page, path + "/edit");
  await page.getByRole("button", { name: "下書きに戻す" }).click();
  await expect(page).toHaveURL(new RegExp(path + "(?:\\?|$)"));
  expect((await page.request.get(url)).status()).toBe(404);
  await visit(page, path + "/edit");
  await page.locator("#title").fill("再公開後の作品");
  await page.getByRole("button", { name: "公開する", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + "(?:\\?|$)"));
  expect((await (await page.request.get(url)).json()).post).toMatchObject({
    id: first.id,
    title: "再公開後の作品",
    createdAt: first.createdAt,
  });
});

test("管理画面でイベントを下書きから公開し、イベント限定の告知を表示", async ({
  page,
}) => {
  await login(page, "u1");
  await visit(page, "/admin");
  await page.getByText("新規イベントを作成").click();
  const create = page.locator("details").first();
  await create.getByLabel("イベント名").fill("年末開発会");
  await create.getByLabel("イベント説明").fill("活動報告を共有します。");
  await create.locator("input[name=startAt]").fill("2026-12-29T10:00");
  await create.locator("input[name=endAt]").fill("2026-12-29T18:00");
  await create.getByRole("button", { name: "イベントを作成" }).click();
  const details = page.locator("details").filter({ hasText: "年末開発会" });
  await expect(details).toHaveCount(1);
  expect(
    JSON.stringify(await (await page.request.get("/api/events")).json()),
  ).not.toContain("年末開発会");
  await details.locator("summary").click();
  await details.getByLabel("公開状態").selectOption("published");
  await details.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByRole("option", { name: "年末開発会" })).toHaveCount(1);
  await page
    .locator("select[name=eventId]")
    .selectOption({ label: "年末開発会" });
  await page.getByLabel("告知タイトル").fill("開発会の参加者への連絡");
  await page.getByLabel("告知本文").fill("最新の作品を準備してください。");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "告知を配信" }).click();
  await expect(page.getByText("開発会の参加者への連絡")).toBeVisible();
  await visit(page, "/events");
  await expect(page.getByText("開発会の参加者への連絡")).toHaveCount(0);
  await page.getByRole("link", { name: /年末開発会/ }).click();
  await expect(page.getByText("開発会の参加者への連絡")).toBeVisible();
});

test("更新・コメント・フォロー・レビュー・ゴール達成を別ユーザーで確認", async ({
  page,
}) => {
  await login(page, "u1");
  await visit(page, "/projects/p1?tab=updates");
  await page.getByLabel("更新タイトル").fill("チーム機能の追加");
  await page.getByLabel("更新内容").fill("新しい機能を試してください。");
  await page.getByRole("button", { name: "更新を公開" }).click();
  await expect(
    page.getByRole("heading", { name: "チーム機能の追加" }),
  ).toBeVisible();
  await visit(page, "/projects/p1?tab=roadmap");
  await page.getByLabel("ゴール名").fill("正式公開の準備");
  await page.getByRole("button", { name: "ゴールを追加" }).click();
  await expect(page.getByText("正式公開の準備")).toBeVisible();
  await login(page, "u3");
  await visit(page, "/projects/p1?tab=roadmap");
  await page.getByRole("button", { name: "応援する" }).click();
  await expect(page.getByText("応援中", { exact: true })).toBeVisible();
  const unfollow = page.getByRole("button", { name: "フォロー解除" });
  if (await unfollow.count()) await unfollow.click();
  await page.getByRole("button", { name: "フォローする", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "フォロー解除" }),
  ).toBeVisible();
  await visit(page, "/timeline?scope=following");
  await expect(page.getByText("チーム機能の追加")).toBeVisible();
  await visit(page, "/projects/p1?tab=reviews");
  await page.locator("select[name=rating]").selectOption("4");
  await page.getByLabel("感想").fill("投稿先を迷わず選べました。");
  await page.getByRole("button", { name: /レビューを(投稿|更新)/ }).click();
  await expect(
    page.locator("article").filter({ hasText: "投稿先を迷わず選べました。" }),
  ).toBeVisible();
  await visit(page, "/projects/p1?tab=comments");
  await page.getByLabel("コメントを書く").fill("続報を楽しみにしています。");
  await page.getByRole("button", { name: "コメントを送信" }).click();
  await expect(page.getByText("続報を楽しみにしています。")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "コメントを送信" }),
  ).toBeVisible();
  await login(page, "u1");
  await visit(page, "/projects/p1?tab=roadmap");
  await expect(page.getByText("応援 1人")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "達成を記録" }).click();
  await page.getByRole("link", { name: /達成 · 投稿へ/ }).click();
  await expect(
    page.getByText("「正式公開の準備」を達成しました！"),
  ).toBeVisible();
  await login(page, "u3");
  await visit(page, "/notifications");
  await expect(
    page.getByText("応援したゴールが達成されました！"),
  ).toBeVisible();
});

test("仲間募集で申請し、承認後にメンバー会話へ参加できる", async ({ page }) => {
  await login(page, "u2");
  await visit(page, "/projects/p1?tab=help");
  await page
    .getByLabel("オーナーへのメッセージ")
    .fill("テストを担当できます。");
  await page.getByRole("button", { name: "参加を申請" }).click();
  await expect(page.getByText("申請中", { exact: true })).toBeVisible();
  expect(
    (
      await page.request.post("/api/messages/conversations", {
        data: { type: "project", projectId: "p1" },
      })
    ).status(),
  ).toBe(403);
  await login(page, "u1");
  await visit(page, "/projects/p1?tab=help");
  const req = page
    .locator("article")
    .filter({ hasText: "テストを担当できます。" });
  page.once("dialog", (dialog) => dialog.accept());
  await req.getByRole("button", { name: "承認する" }).click();
  await expect(req.getByText("承認済み")).toBeVisible();
  await login(page, "u2");
  await visit(page, "/projects/p1?tab=help");
  await page.getByRole("link", { name: "メンバーの会話へ" }).click();
  await page.getByRole("button", { name: "作品の会話を開く" }).click();
  await page.locator("textarea[name=body]").fill("検証の準備ができました。");
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await expect(
    page.getByText("検証の準備ができました。", { exact: true }),
  ).toBeVisible();
  const thread = new URL(page.url()).pathname;
  await login(page, "u3");
  expect((await page.request.get(thread)).status()).toBe(403);
  await login(page, "u1");
  await visit(page, thread);
  await expect(
    page.getByText("検証の準備ができました。", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('header a[href="/messages"]').first(),
  ).toHaveAccessibleName(/メッセージ 未読/);
});

test("プロフィールと通知設定を保存して、ゲスト表示と受信設定を確認する", async ({
  page,
}) => {
  await login(page, "u2");
  await visit(page, "/settings");
  await page.getByLabel("自己紹介").fill("小さなツールを作っています。");
  await page.getByLabel("ウェブサイト").fill("https://example.test/profile");
  await page.getByRole("button", { name: "プロフィールを保存" }).click();
  await expect(page.locator("#profile").getByRole("status")).toHaveText(
    "保存しました。",
  );
  await page.getByLabel("メッセージのアプリ内通知").uncheck();
  await page
    .locator("form")
    .filter({ has: page.locator('input[name="notificationSettings"]') })
    .getByRole("button", { name: "保存", exact: true })
    .click();
  await expect(page.getByText("通知設定を保存しました。")).toBeVisible();
  expect(
    (await (await page.request.get("/api/me/notification-settings")).json())
      .rules.message.inApp,
  ).toBe(false);
  await page.context().clearCookies();
  expect((await page.goto("/users/u2"))?.ok()).toBe(true);
  await expect(page.getByText("小さなツールを作っています。")).toBeVisible();
  await expect(page.getByText("https://example.test/profile")).toHaveAttribute(
    "href",
    "https://example.test/profile",
  );
  await expect(page.getByText(/本人のみ/)).toHaveCount(0);
  expect((await page.request.get("/api/notifications")).status()).toBe(401);
  expect((await page.request.get("/api/cron/outbox")).status()).toBe(401);
});

test("スマホのメニューとキーボードで作品を絞り込み、条件を解除できる", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "u1");
  await visit(page, "/dashboard");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  const menu = page.getByRole("button", { name: "メニュー" });
  await menu.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page
    .locator("header")
    .getByRole("link", { name: "プロジェクト" })
    .click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await page.getByLabel("キーワード").fill("AI Code Assistant");
  await page.getByLabel("キーワード").press("Enter");
  await expect(
    page.getByRole("link", { name: "AI Code Assistant", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Growth Hack Platform", exact: true }),
  ).toHaveCount(0);
  const filters = page.locator("details").first();
  if (!(await filters.evaluate((node) => node.hasAttribute("open"))))
    await filters.locator("summary").click();
  await page.getByRole("link", { name: "条件をクリア" }).click();
  await expect(
    page.getByRole("link", { name: "Growth Hack Platform", exact: true }),
  ).toBeVisible();
});
