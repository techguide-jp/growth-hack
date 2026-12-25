import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  users,
  notifications,
  notificationSettings,
  emailOutbox,
  projects,
  updates,
  comments,
  timelinePosts,
} from "$lib/server/db/schema";
import {
  normalizeNotificationRules,
  type NotificationRuleId,
} from "$lib/shared/settings";
import type { ReactionTargetType } from "$lib/shared/domain";
import { ensure, type Tx } from "./access";

export function preferences(rules: unknown, type: NotificationRuleId) {
  return normalizeNotificationRules(rules)[type];
}

export async function notify(
  tx: Tx,
  recipients: string[],
  actor: string,
  type: NotificationRuleId,
  text: string,
  href: string,
) {
  const ids = [...new Set(recipients)].filter((id) => id !== actor);
  // 本文や決済参照を複製せず、閲覧時にリンク先の権限を再確認する。
  const payload = { text, href };
  for (let offset = 0; offset < ids.length; offset += 500) {
    const rows = await tx
      .select({
        id: users.id,
        email: users.email,
        verified: users.emailVerified,
        rules: notificationSettings.rules,
      })
      .from(users)
      .leftJoin(notificationSettings, eq(notificationSettings.userId, users.id))
      .where(inArray(users.id, ids.slice(offset, offset + 500)));
    const app = [],
      mail = [];
    for (const u of rows) {
      const setting = preferences(u.rules, type);
      if (setting.inApp)
        app.push({ id: crypto.randomUUID(), userId: u.id, type, payload });
      if (setting.email && u.verified)
        mail.push({
          id: crypto.randomUUID(),
          recipientUserId: u.id,
          toEmail: u.email,
          templateId: type,
          payload,
        });
    }
    if (app.length) await tx.insert(notifications).values(app);
    if (mail.length) await tx.insert(emailOutbox).values(mail);
  }
}

export async function notifyInteraction(
  tx: Tx,
  actor: string,
  type: "comment" | "reaction",
  target: ReactionTargetType,
  id: string,
) {
  let recipient: string | undefined;
  if (target === "comment") {
    const [row] = await tx.select().from(comments).where(eq(comments.id, id));
    if (!row) return;
    recipient = row.authorUserId;
    target = row.targetType;
    id = row.targetId;
  }
  let href;
  if (target === "update") {
    const [row] = await tx.select().from(updates).where(eq(updates.id, id));
    if (!row) return;
    recipient ??= row.authorUserId;
    const encoded = encodeURIComponent(id);
    href = `/projects/${encodeURIComponent(row.projectId)}?tab=updates&updateId=${encoded}#update-${encoded}`;
  } else if (target === "project") {
    const [row] = await tx
      .select({ owner: projects.ownerUserId })
      .from(projects)
      .where(eq(projects.id, id));
    recipient ??= row?.owner;
    href = "/projects/" + id + (type === "comment" ? "?tab=comments" : "");
  } else {
    const [row] = await tx
      .select({ author: timelinePosts.authorUserId })
      .from(timelinePosts)
      .where(eq(timelinePosts.id, id));
    recipient ??= row?.author;
    href = "/timeline/" + id;
  }
  if (recipient)
    await notify(
      tx,
      [recipient],
      actor,
      type,
      type === "comment"
        ? "新しいコメントが届きました。"
        : "リアクションが届きました。",
      href,
    );
}

export async function listNotifications(userId: string, page = 1) {
  const db = getDb();
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), notifications.id)
    .limit(21)
    .offset((page - 1) * 20);
  return {
    items: rows
      .slice(0, 20)
      .map(({ id, createdAt, readAt, payload, type }) => ({
        id,
        createdAt,
        readAt,
        type,
        text: String(payload.text ?? payload.message ?? "お知らせがあります。"),
        href:
          typeof payload.href === "string" && /^\/(?![\/\\])/.test(payload.href)
            ? payload.href
            : "/notifications",
      })),
    hasNext: rows.length > 20,
    page,
  };
}
export async function unreadNotifications(userId: string) {
  return getDb().$count(
    notifications,
    and(eq(notifications.userId, userId), isNull(notifications.readAt)),
  );
}
export async function markNotification(userId: string, id?: string) {
  const result = await getDb()
    .update(notifications)
    .set({ readAt: sql`coalesce(${notifications.readAt},now())` })
    .where(
      and(
        eq(notifications.userId, userId),
        id ? eq(notifications.id, id) : isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  ensure(!id || result.length, 404, "通知が見つかりません。");
  return { updated: result.length };
}
