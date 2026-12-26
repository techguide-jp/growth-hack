import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils } from "better-auth/plugins";
import * as schema from "../src/lib/server/db/schema.ts";

// テスト専用の使い捨てDB。既存DB・外部認証・本番メールは使わない。
const db = await PGlite.create();
const server = new PGLiteSocketServer({ db, port: 56491, host: "127.0.0.1" });
const baseURL = "http://127.0.0.1:54219";
const secret = randomBytes(40).toString("base64url");
const env = {
  ...process.env,
  APP_ENV: "e2e",
  DATABASE_URL: "postgresql://postgres@127.0.0.1:56491/postgres",
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: baseURL,
  ADMIN_EMAILS: "",
  NOTIFICATION_EMAIL_ENABLED: "false",
  RESEND_API_KEY: "",
  CRON_SECRET: "",
  MEDIA_STORAGE_DRIVER: "local",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  GITHUB_CLIENT_ID: "",
  GITHUB_CLIENT_SECRET: "",
  BLOB_READ_WRITE_TOKEN: "",
};
const start = (args, extra = {}) =>
  spawn(process.execPath, args, {
    stdio: "inherit",
    env: { ...env, ...extra },
  });
async function run(args, extra) {
  const [code] = await once(start(args, extra), "exit");
  if (code !== 0)
    throw new Error("テストコマンドに失敗しました " + args.join(" "));
}
let app;
await server.start();
try {
  await run(["scripts/run-drizzle.mjs", "migrate"]);
  await run(["--experimental-strip-types", "scripts/seed-db.ts"]);
  await db.exec(
    "delete from project_screenshots where image_url like 'https://placehold.co/%'",
  );
  const auth = betterAuth({
    baseURL,
    secret,
    database: drizzleAdapter(drizzle(db, { schema }), {
      provider: "pg",
      schema,
    }),
    user: {
      modelName: "users",
      fields: { name: "displayName", image: "avatarUrl" },
    },
    session: { modelName: "sessions" },
    plugins: [testUtils()],
  });
  const ctx = await auth.$context;
  const cookies = {};
  for (const userId of ["u1", "u2", "u3"])
    cookies[userId] = (await ctx.test.login({ userId })).cookies;
  app = start([
    "--import",
    "./scripts/e2e-ticketcraft.mjs",
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    "--port",
    "54219",
    "--strictPort",
  ]);
  for (let i = 0; i < 90; i++) {
    if (app.exitCode !== null)
      throw new Error("テスト用サーバーが停止しました。");
    const result = await fetch(baseURL + "/api/me").catch(() => null);
    if (result?.ok) break;
    await delay(500);
  }
  await run(
    [
      "node_modules/@playwright/test/cli.js",
      "test",
      "--max-failures=2",
      ...process.argv.slice(2),
    ],
    { E2E_COOKIES: JSON.stringify(cookies) },
  );
} finally {
  if (app && app.exitCode === null) {
    app.kill();
    await once(app, "exit");
  }
  await server.stop();
  await db.close();
}
