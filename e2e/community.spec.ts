import { expect, test, type Page } from "@playwright/test";

const eventImage = "https://ticketcraft.jp/images/test-event.webp";

test.beforeEach(async ({ page }) => {
  await page.route(eventImage, (route) =>
    route.fulfill({ path: "src/lib/assets/community-workbench-small.webp" }),
  );
});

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
    if (path === "/notifications") {
      await expect(
        page.getByText("未読はありません", { exact: true }),
      ).toBeVisible();
      await expect(
        page.locator('header a[href="/messages"]'),
      ).toHaveAccessibleName(/メッセージ 未読[1-9]/);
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
test("ホームはログイン状態で投稿フォームと紹介を切り替え、見出しの語を分割しない", async ({
  page,
}, info) => {
  const hero = page.getByRole("region", { name: /ハッカソンのあとも/ });
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /ハッカソンのあとも/ }),
    ).toBeVisible();
    await expect(page.getByLabel("進捗本文")).toHaveCount(0);
    await hero.getByRole("img").evaluate((el: HTMLImageElement) => el.decode());
    const post = hero.getByRole("link", { name: "進捗を投稿する" });
    const explore = hero.getByRole("link", { name: "作品を探す" });
    await expect(post).toHaveAttribute("href", "/timeline");
    await expect(explore).toHaveAttribute("href", "/projects");
    const primary = (await post.boundingBox())!;
    expect(primary.height).toBeGreaterThanOrEqual(44);
    expect(primary.y).toBe((await explore.boundingBox())!.y);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await page
        .locator("h1 span")
        .evaluateAll((els) =>
          els.every(
            (el) =>
              el.clientHeight <=
              parseFloat(getComputedStyle(el).lineHeight) + 1,
          ),
        ),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath(width + "-guest.png") });
  }
  await login(page, "u1");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await visit(page, "/");
    await expect(hero).toHaveCount(0);
    await expect(page.getByLabel("進捗本文")).toBeInViewport();
    await expect(
      page.getByRole("heading", { name: "タイムライン", exact: true }),
    ).toBeInViewport();
    await page.screenshot({ path: info.outputPath(width + "-home.png") });
    const summary = page
      .locator("main summary")
      .filter({ hasText: "お知らせ" });
    await summary.press("Enter");
    await expect(
      page.getByText("開発の詰まりポイントを相談投稿で共有してみましょう。"),
    ).toBeVisible();
  }
});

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
test("支援の受領通知は自動既読に失敗しても再試行でき、公開値に取引参照を含めない", async ({
  page,
}, info) => {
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
  await page.route(
    "**/api/notifications/read",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await visit(page, "/notifications");
  await expect(page.getByText("受領が確認されました。")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText(
    "通知の既読状態を更新できませんでした。",
  );
  await expect(
    page.locator('header a[href="/notifications"]'),
  ).toHaveAccessibleName(/通知 未読[1-9]/);
  await expect(page.getByText("未読", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("1440-retry.png") });
  await page.getByRole("button", { name: "再試行" }).press("Enter");
  await expect(
    page.locator('header a[href="/notifications"]').first(),
  ).toHaveAccessibleName("通知 未読0件");
  await expect(page.getByRole("alert")).toHaveCount(0);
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
  const guild = page.getByRole("link", { name: /試用・仲間募集の例へ/ });
  await expect(guild).toHaveCount(0);
  const url = "/api/timeline/project-created-" + id;
  expect((await page.request.get(url)).status()).toBe(404);
  await visit(page, path + "/edit");
  await page.getByRole("button", { name: "公開する", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + "(?:\\?|$)"));
  await expect(guild).toBeVisible();
  await expect(guild).toHaveAttribute(
    "href",
    "https://guild.valuegate.tech/quests",
  );
  await expect(guild).toHaveAttribute("rel", /noreferrer/);
  await expect(guild).toHaveAttribute("referrerpolicy", "no-referrer");
  const first = (await (await page.request.get(url)).json()).post;
  expect(first.title).toBe("継続開発のテスト作品");
  await visit(page, path + "/edit");
  await page.getByRole("button", { name: "下書きに戻す" }).click();
  await expect(page).toHaveURL(new RegExp(path + "(?:\\?|$)"));
  await expect(guild).toHaveCount(0);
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

test("開催予定には共同主催を含め、外部イベントと投稿先のルームを区別する", async ({
  page,
}) => {
  await login(page, "u1");
  for (const path of ["/", "/dashboard", "/timeline", "/events"]) {
    await visit(page, path);
    const link = page.getByRole("link", { name: /共同主催テスト会/ });
    await expect(link).toHaveAttribute(
      "href",
      "https://ticketcraft.jp/events/future",
    );
    await expect(link).toContainText("11:00");
    const thumbnail = link.locator("img");
    await expect(thumbnail).toHaveAttribute("src", eventImage);
    await thumbnail.scrollIntoViewIfNeeded();
    await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
    await expect(thumbnail).toHaveCSS("object-fit", "contain");
    await expect(
      page.getByText("過去のテスト会", { exact: false }),
    ).toHaveCount(0);
    await expect(
      page.locator("option").filter({ hasText: "共同主催テスト会" }),
    ).toHaveCount(0);
  }
  await page.locator('main a[href="/events/ev1"]').click();
  await expect(page).toHaveURL(/\/events\/ev1$/);
});

test("サムネイルを読み込めないときもイベントの日時とリンクを残す", async ({
  page,
}) => {
  await login(page, "u1");
  await page.route(eventImage, (route) => route.fulfill({ status: 404 }));
  const failed = page.waitForResponse(eventImage);
  await visit(page, "/events");
  expect((await failed).status()).toBe(404);
  const link = page.getByRole("link", { name: /共同主催テスト会/ });
  await expect(link.locator("img")).toHaveCount(0);
  await expect(link).toContainText("11:00");
  await expect(link).toHaveAttribute(
    "href",
    "https://ticketcraft.jp/events/future",
  );
  await expect(page.locator('main a[href="/events/ev1"] img')).toHaveCount(0);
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
  const year = new Date().getFullYear() + 1;
  await create.locator("input[name=startAt]").fill(`${year}-12-29T10:00`);
  await create.locator("input[name=endAt]").fill(`${year}-12-29T18:00`);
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
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.press("Enter");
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

test("通知は先読みでは未読のままで、表示時に自動で既読になり、会話と設定へ移動できる", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning")
      errors.push(msg.text());
  });
  let writes = 0;
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      req.url().endsWith("/api/notifications/read")
    )
      writes++;
  });
  await login(page, "u1");
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, "/");
  const bell = page.locator('header a[href="/notifications"]');
  await expect(bell).toBeInViewport();
  await expect(bell).toHaveAccessibleName(/通知 未読[1-9]/);
  await expect(bell.locator("span.bg-rose-600")).toBeVisible();
  const shortcuts = page.getByRole("navigation", { name: "ショートカット" });
  const mobileBell = shortcuts.getByRole("link", { name: /通知 未読/ });
  const preloaded = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/notifications/__data.json",
  );
  await bell.hover();
  expect((await preloaded).ok()).toBe(true);
  const notifications = async () =>
    (await (await page.request.get("/api/notifications")).json()).items as {
      id: string;
      readAt: string | null;
    }[];
  const unread = (await notifications()).filter((item) => !item.readAt);
  expect(unread.length).toBeGreaterThan(0);
  expect(writes).toBe(0);
  await bell.click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page).toHaveTitle("通知 | Growth Hack");
  await expect(
    page.getByRole("heading", { name: "通知", exact: true }),
  ).toBeVisible();
  await expect(bell).toHaveAccessibleName("通知 未読0件");
  await expect(mobileBell).toHaveAccessibleName("通知 未読0件");
  await expect(
    page.getByText("未読はありません", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("未読", { exact: true })).toHaveCount(0);
  expect((await notifications()).filter((item) => !item.readAt)).toHaveLength(
    0,
  );
  expect(writes).toBe(1);
  const conversation = page
    .getByRole("link", { name: "会話を開く" })
    .and(page.locator('[href="/messages/cv1"]'))
    .first();
  await expect(conversation).toBeVisible();
  for (const width of [1440, 320, 390]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(width + "-notifications.png"),
    });
  }
  expect(errors).toEqual([]);
  await conversation.click();
  await expect(page).toHaveURL(/\/messages\/cv1$/);
  await shortcuts.getByRole("link", { name: /通知 未読/ }).click();
  await page.getByRole("link", { name: "通知設定", exact: true }).click();
  const heading = page.getByRole("heading", { name: "通知設定", exact: true });
  await expect(heading).toBeInViewport();
  await expect(page).toHaveURL(
    /settings\?section=notifications#notifications$/,
  );
  const email = page.getByLabel("メッセージのメール通知");
  const target = email.locator("..");
  for (const width of [390, 320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 844 });
    await expect(heading).toBeInViewport();
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(64);
    for (const name of ["アプリ内", "メール"]) {
      const column = page.getByRole("columnheader", { name, exact: true });
      expect((await column.boundingBox())!.height).toBeLessThan(44);
    }
    const box = (await target.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 390)
      await page.screenshot({ path: info.outputPath("390-settings.png") });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const initial = await email.isChecked();
  await target.click({ position: { x: 5, y: 6 } });
  expect(await email.isChecked()).toBe(!initial);
  await email.press("Space");
  expect(await email.isChecked()).toBe(initial);
  await visit(page, "/settings?section=notifications");
  await expect(heading).toBeInViewport();
  await shortcuts.getByRole("link", { name: /通知 未読/ }).click();
  await expect(bell).toHaveAccessibleName("通知 未読0件");
  await expect(
    page.getByRole("status").filter({ hasText: "未読はありません" }),
  ).toBeVisible();
  expect(writes).toBe(1);
  await page.context().clearCookies();
  await page.goto("/settings?section=notifications#notifications");
  await expect(page).toHaveURL(/\/login\?/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(
    "/settings?section=notifications",
  );
});

test("スマホの下部ナビとタブレットのヘッダーから会話・投稿を開ける", async ({
  page,
}, info) => {
  await login(page, "u1");
  await visit(page, "/messages");
  for (const width of [320, 390, 768, 1024, 1094, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const header = page.locator("header");
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(66);
    await expect(header.getByRole("button", { name: "メニュー" })).toHaveCount(
      width < 1280 ? 1 : 0,
    );
    const list = await page
      .getByRole("heading", { name: "会話一覧" })
      .boundingBox();
    const create = await page
      .getByRole("heading", { name: "会話を始める" })
      .boundingBox();
    expect(list!.y).toBeLessThan(create!.y);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([1024, 390].includes(width))
      await page.screenshot({ path: info.outputPath(width + "-messages.png") });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const shortcuts = page.getByRole("navigation", { name: "ショートカット" });
  await expect(shortcuts.getByRole("link")).toHaveCount(5);
  await shortcuts.getByRole("link", { name: "投稿", exact: true }).click();
  await expect(page).toHaveURL(/\/#post$/);
  const input = page.getByLabel("進捗本文");
  await expect(input).toBeInViewport();
  const send = page.getByRole("button", { name: "投稿する", exact: true });
  expect(
    (await send.boundingBox())!.y + (await send.boundingBox())!.height,
  ).toBeLessThan((await shortcuts.boundingBox())!.y);
  const progress = "スマホから進捗を投稿できるようになりました。";
  await input.fill(progress);
  await page.route(
    "**/api/timeline",
    (route) =>
      route.fulfill({
        status: 503,
        json: { message: "投稿を再試行してください。" },
      }),
    { times: 1 },
  );
  await send.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "投稿を再試行してください。" }),
  ).toBeVisible();
  await expect(input).toHaveValue(progress);
  await send.click();
  await expect(input).toHaveValue("");
  await expect(page.getByText("投稿しました。", { exact: true })).toBeVisible();
  await expect(
    page.locator("main").getByText(progress, { exact: true }).first(),
  ).toBeVisible();
  await page.context().clearCookies();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /ハッカソンのあとも/ }),
  ).toBeVisible();
  await expect(page.getByText(progress, { exact: true }).first()).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 940 });
    const hero = page.getByRole("region", { name: /ハッカソンのあとも/ });
    await hero.getByRole("img").evaluate((el: HTMLImageElement) => el.decode());
    await expect(
      page
        .getByRole("group", { name: "リアクション" })
        .first()
        .getByRole("link"),
    ).toHaveCount(5);
    await page.screenshot({ path: info.outputPath(width + "-public.png") });
    await page.screenshot({
      path: info.outputPath(width + "-full.png"),
      fullPage: true,
    });
  }
});

test("作品の縦横の画像を切らずに表示し、切り替えボタンを画像に重ねない", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /ハッカソンのあとも/ }),
  ).toBeVisible();
  const images = [];
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    images.push({
      name: `home-${width}.png`,
      mimeType: "image/png",
      buffer: await page.screenshot(),
    });
  }
  await login(page, "u1");
  const edit = "/projects/p1/edit";
  const save = page.getByRole("button", { name: "公開状態のまま保存" });
  await visit(page, edit);
  await page.locator("#screenshots").setInputFiles(images);
  await expect(page.getByAltText(/home-390/)).toHaveCSS(
    "object-fit",
    "contain",
  );
  await save.click();
  await expect(page).toHaveURL(/\/projects\/p1(\?|$)/);
  const hero = page.getByAltText(/のスクリーンショット$/);
  const second = page.getByRole("button", { name: "画像2を表示" });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await page.goto("/projects");
    const card = page
      .locator("article")
      .filter({ has: page.locator('a[href="/projects/p1"]') });
    const cover = card.locator("img").first();
    await expect(cover).toHaveCSS("object-fit", "contain");
    await cover.evaluate((img: HTMLImageElement) => img.decode());
    await page.screenshot({ path: info.outputPath(width + "-projects.png") });
    await visit(page, "/projects/p1");
    await expect(hero).toHaveCSS("object-fit", "contain");
    await hero.evaluate((img: HTMLImageElement) => img.decode());
    const box = (await hero.boundingBox())!;
    expect((await second.boundingBox())!.y).toBeGreaterThanOrEqual(
      box.y + box.height,
    );
    await page.screenshot({ path: info.outputPath(width + "-detail.png") });
    await second.click();
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(() =>
        hero.evaluate(
          (img: HTMLImageElement) => img.naturalHeight > img.naturalWidth,
        ),
      )
      .toBe(true);
  }
  await visit(page, edit);
  const kept = page
    .locator("div")
    .filter({ has: page.getByAltText(/登録済みスクリーンショット/) });
  for (const index of [2, 1]) {
    await kept
      .filter({ has: page.getByAltText("登録済みスクリーンショット " + index) })
      .last()
      .getByRole("button", { name: "削除" })
      .click();
  }
  await save.click();
  await expect(page).toHaveURL(/\/projects\/p1(\?|$)/);
  await expect(hero).toHaveCount(0);
});

test("リアクションの種類と件数が読め、送信・取消・失敗時の状態を区別できる", async ({
  page,
}, info) => {
  await page.goto("/timeline/tp1");
  const group = page.getByRole("group", { name: "リアクション" });
  const heart = group.getByRole("button", { name: /^いいね / });
  await group.getByRole("link", { name: /^いいね / }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Ftimeline%2Ftp1$/);
  await login(page, "u1");
  await visit(page, "/timeline/tp1");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(group.getByRole("button")).toHaveCount(5);
    for (const label of ["拍手", "いいね", "なるほど", "アツい", "助ける"]) {
      const button = group.getByRole("button", {
        name: new RegExp("^" + label + " "),
      });
      await expect(button.getByText(label, { exact: true })).toBeVisible();
      await expect
        .poll(() =>
          button
            .locator("use")
            .evaluate((el: SVGGraphicsElement) => el.getBBox().width),
        )
        .toBeGreaterThan(0);
      const rect = (await button.boundingBox())!;
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(heart).toHaveAccessibleName("いいね 0件");
  let resume!: () => void;
  const response = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(
    "**/api/reactions",
    async (route) => {
      await response;
      await route.fulfill({
        status: 503,
        json: { message: "送信に失敗しました。" },
      });
    },
    { times: 1 },
  );
  await heart.press("Enter");
  try {
    await expect(heart).toHaveAttribute("aria-busy", "true");
    await expect(group.getByRole("button", { name: /^拍手 / })).toBeDisabled();
    await expect(heart).toHaveAccessibleName("いいね 1件");
  } finally {
    resume();
  }
  await expect(page.getByRole("alert")).toHaveText("送信に失敗しました。");
  await expect(heart).toHaveAccessibleName("いいね 0件");
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-busy", "false");
  await visit(page, "/timeline/tp1");
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(heart).toHaveAccessibleName("いいね 1件");
  await expect(page.getByRole("button", { name: "コメントを送信" })).toHaveText(
    "送信",
  );
  await page.screenshot({ path: info.outputPath("390-reactions.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: info.outputPath("1440-reactions.png") });
  await heart.click();
  await expect(heart).toHaveAttribute("aria-busy", "false");
  await visit(page, "/timeline/tp1");
  await expect(heart).toHaveAccessibleName("いいね 0件");
  await expect(heart).toHaveAttribute("aria-pressed", "false");
});
