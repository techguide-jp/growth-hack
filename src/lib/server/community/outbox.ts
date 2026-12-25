import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  emailOutbox,
  notificationSettings,
  users,
} from "$lib/server/db/schema";
import {
  NOTIFICATION_RULE_ID_VALUES,
  NOTIFICATION_SETTINGS_PATH,
  type NotificationRuleId,
} from "$lib/shared/settings";
import { preferences } from "./notifications";

const label: Record<NotificationRuleId, string> = {
  comment: "コメント・参加のお知らせ",
  reaction: "リアクション・応援のお知らせ",
  message: "新着メッセージ",
  support: "支援記録のお知らせ",
  announcement: "運営からのお知らせ",
};
export function deliveryConfig() {
  const {
    RESEND_API_KEY: key,
    NOTIFICATION_FROM: from,
    BETTER_AUTH_URL: url,
    NOTIFICATION_EMAIL_ENABLED: enabled,
  } = process.env;
  if (!key || !from || !url || enabled !== "true" || !URL.canParse(url))
    return null;
  return { key, from, origin: new URL(url).origin };
}

async function claim() {
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(emailOutbox)
      .where(
        and(
          eq(emailOutbox.status, "queued"),
          isNotNull(emailOutbox.recipientUserId),
          lte(emailOutbox.nextAttemptAt, new Date()),
        ),
      )
      .orderBy(emailOutbox.nextAttemptAt, emailOutbox.id)
      .limit(1)
      .for("update", { skipLocked: true });
    if (!row) return null;
    // 配信中の行を短時間予約し、外部通信中はDB接続を解放する。
    const [reserved] = await tx
      .update(emailOutbox)
      .set({
        attempts: row.attempts + 1,
        nextAttemptAt: new Date(Date.now() + 60000),
      })
      .where(eq(emailOutbox.id, row.id))
      .returning();
    return reserved;
  });
}
export async function deliver(
  limit: number,
  config = deliveryConfig(),
  send: typeof fetch = fetch,
) {
  const counts = { sent: 0, failed: 0, retry: 0, disabled: !config };
  if (!config) return counts;
  const db = getDb();
  const start = Date.now();
  for (let i = 0; i < limit && Date.now() - start < 20000; i++) {
    const row = await claim();
    if (!row) break;
    const [recipient] = await db
      .select({
        email: users.email,
        verified: users.emailVerified,
        rules: notificationSettings.rules,
      })
      .from(users)
      .leftJoin(notificationSettings, eq(notificationSettings.userId, users.id))
      .where(eq(users.id, row.recipientUserId!));
    const type = NOTIFICATION_RULE_ID_VALUES.find(
      (key) => key === row.templateId,
    );
    const valid =
      recipient?.verified &&
      recipient.email === row.toEmail &&
      type &&
      preferences(recipient.rules, type).email;
    const where = and(
      eq(emailOutbox.id, row.id),
      eq(emailOutbox.attempts, row.attempts),
    );
    if (!valid || !type) {
      await db
        .update(emailOutbox)
        .set({ status: "failed", lastError: "配信対象外" })
        .where(where);
      counts.failed++;
      continue;
    }
    let failure: string | null = null;
    try {
      const url = new URL(String(row.payload.href), config.origin);
      const href =
        url.origin === config.origin
          ? url.href
          : config.origin + "/notifications";
      const res = await send("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(4000),
        headers: {
          Authorization: "Bearer " + config.key,
          "Content-Type": "application/json",
          "Idempotency-Key": "growth-hach/" + row.id,
        },
        body: JSON.stringify({
          from: config.from,
          to: [recipient.email],
          subject: "[Growth Hack] " + label[type],
          text: [
            String(row.payload.text),
            href,
            "",
            "通知設定",
            config.origin + NOTIFICATION_SETTINGS_PATH,
          ].join("\n"),
        }),
      });
      if (!res.ok) failure = "HTTP " + res.status;
    } catch {
      failure = "送信中の通信エラー";
    }
    if (!failure) {
      await db
        .update(emailOutbox)
        .set({ status: "sent", sentAt: new Date(), lastError: null })
        .where(where);
      counts.sent++;
    } else {
      const terminal = row.attempts >= 5;
      await db
        .update(emailOutbox)
        .set({
          status: terminal ? "failed" : "queued",
          nextAttemptAt: new Date(Date.now() + 60000 * 2 ** (row.attempts - 1)),
          lastError: failure,
        })
        .where(where);
      counts[terminal ? "failed" : "retry"]++;
      console.warn("notification_delivery", {
        id: row.id,
        attempt: row.attempts,
        failure,
      });
      if (failure === "HTTP 429" || failure === "送信中の通信エラー") break;
    }
  }
  return counts;
}
