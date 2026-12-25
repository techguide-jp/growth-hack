import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  conversationMembers,
  conversations,
  messageReads,
  messages,
  projectMembers,
  projects,
  users,
} from "$lib/server/db/schema";
import type { CreateConversationInput } from "$lib/shared/domain";
import {
  ensure,
  memberCondition,
  requireContributor,
  type Tx,
  type DB,
} from "../community/access";
import { notify } from "../community/notifications";

export async function getConversationById(id: string) {
  const [row] = await getDb()
    .select()
    .from(conversations)
    .where(eq(conversations.id, id));
  return row ?? null;
}
function permitted(userId: string) {
  return and(
    eq(conversationMembers.userId, userId),
    or(
      eq(conversations.type, "direct"),
      and(eq(projects.status, "published"), memberCondition(userId)),
    ),
  );
}
async function requireThread(userId: string, id: string, db: DB | Tx) {
  const [row] = await db
    .select({ thread: conversations })
    .from(conversations)
    .innerJoin(
      conversationMembers,
      eq(conversationMembers.conversationId, conversations.id),
    )
    .leftJoin(projects, eq(projects.id, conversations.projectId))
    .where(and(eq(conversations.id, id), permitted(userId)));
  ensure(row, 403, "この会話を開く権限がありません。");
  return row.thread;
}
export async function isConversationMember(id: string, userId: string) {
  const [row] = await getDb()
    .select({ id: conversations.id })
    .from(conversations)
    .innerJoin(
      conversationMembers,
      eq(conversationMembers.conversationId, conversations.id),
    )
    .leftJoin(projects, eq(projects.id, conversations.projectId))
    .where(and(eq(conversations.id, id), permitted(userId)));
  return !!row;
}

async function participants(tx: Tx, projectId: string, ownerId: string) {
  const members = await tx
    .select({ id: projectMembers.userId })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));
  return [...new Set([ownerId, ...members.map((m) => m.id)])];
}

export async function openConversation(
  userId: string,
  input: CreateConversationInput,
) {
  return getDb().transaction(async (tx) => {
    let ids: string[], threadKey: string;
    if (input.type === "project") {
      const project = await requireContributor(input.projectId, userId, tx);
      ids = await participants(tx, project.id, project.ownerUserId);
      threadKey = "project:" + project.id;
    } else {
      ensure(userId !== input.userId, 400, "宛先を確認してください。");
      const [other] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, input.userId));
      ensure(other, 404, "宛先が見つかりません。");
      ids = [userId, input.userId].sort();
      threadKey = "direct:" + JSON.stringify(ids);
    }
    const [thread] = await tx
      .insert(conversations)
      .values({
        id: crypto.randomUUID(),
        type: input.type,
        threadKey,
        projectId: input.type === "project" ? input.projectId : null,
      })
      .onConflictDoUpdate({
        target: conversations.threadKey,
        set: { threadKey },
      })
      .returning({ id: conversations.id });
    await tx
      .insert(conversationMembers)
      .values(ids.map((id) => ({ userId: id, conversationId: thread.id })))
      .onConflictDoNothing();
    return thread;
  });
}

// ヘッダーでは本文・参加者名を読み込まず、アクセス可能な会話の未読件数だけを取得する。
export async function unreadMessages(userId: string) {
  const [row] = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(conversationMembers)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMembers.conversationId),
    )
    .innerJoin(messages, eq(messages.conversationId, conversations.id))
    .leftJoin(projects, eq(projects.id, conversations.projectId))
    .leftJoin(
      messageReads,
      and(
        eq(messageReads.conversationId, conversations.id),
        eq(messageReads.userId, userId),
      ),
    )
    .where(
      and(
        permitted(userId),
        sql`${messages.senderUserId}<>${userId} and (${messages.createdAt},${messages.id})>(coalesce(${messageReads.lastReadAt},'-infinity'),coalesce(${messageReads.lastReadMessageId},''))`,
      ),
    );
  return row.count;
}

export function listUserConversations(userId: string, id?: string) {
  return getDb()
    .select({
      id: conversations.id,
      type: conversations.type,
      updatedAt: conversations.updatedAt,
      title: sql<string>`coalesce(${projects.title},(select u.display_name from conversation_members cm join users u on u.id=cm.user_id where cm.conversation_id=${conversations.id} and cm.user_id<>${userId} limit 1),'退会済みユーザー')`,
      lastMessage: sql<
        string | null
      >`(select left(m.body,100) from messages m where m.conversation_id=${conversations.id} order by m.created_at desc,m.id desc limit 1)`,
      unread: sql<number>`(select count(*)::int from messages m where m.conversation_id=${conversations.id} and m.sender_user_id<>${userId} and (m.created_at,m.id)>(coalesce(${messageReads.lastReadAt},'-infinity'),coalesce(${messageReads.lastReadMessageId},'')))`,
    })
    .from(conversationMembers)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMembers.conversationId),
    )
    .leftJoin(projects, eq(projects.id, conversations.projectId))
    .leftJoin(
      messageReads,
      and(
        eq(messageReads.conversationId, conversations.id),
        eq(messageReads.userId, userId),
      ),
    )
    .where(and(permitted(userId), id ? eq(conversations.id, id) : undefined))
    .orderBy(desc(conversations.updatedAt), conversations.id);
}

export async function listMessagesForConversation(
  userId: string,
  id: string,
  cursor?: string | null,
) {
  const db = getDb();
  await requireThread(userId, id, db);
  const rows = await db
    .select({
      id: messages.id,
      body: messages.body,
      senderUserId: messages.senderUserId,
      createdAt: messages.createdAt,
      name: users.displayName,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderUserId))
    .where(
      and(
        eq(messages.conversationId, id),
        cursor
          ? sql`(${messages.createdAt},${messages.id}) < (select created_at,id from messages where id=${cursor} and conversation_id=${id})`
          : undefined,
      ),
    )
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(21);
  return {
    messages: rows.slice(0, 20).reverse(),
    nextCursor: rows.length > 20 ? rows[19].id : null,
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  body: string,
) {
  return getDb().transaction(async (tx) => {
    const thread = await requireThread(userId, conversationId, tx);
    await tx
      .update(conversations)
      .set({ updatedAt: sql`clock_timestamp()` })
      .where(eq(conversations.id, conversationId));
    const [message] = await tx
      .insert(messages)
      .values({
        id: crypto.randomUUID(),
        conversationId,
        senderUserId: userId,
        body,
        createdAt: sql`clock_timestamp()`,
      })
      .returning();
    const members = await tx
      .select({ id: conversationMembers.userId })
      .from(conversationMembers)
      .where(
        and(
          eq(conversationMembers.conversationId, conversationId),
          thread.projectId
            ? inArray(
                conversationMembers.userId,
                await participants(
                  tx,
                  thread.projectId,
                  (await requireContributor(thread.projectId, userId, tx))
                    .ownerUserId,
                ),
              )
            : undefined,
        ),
      );
    await notify(
      tx,
      members.map((m) => m.id),
      userId,
      "message",
      "新しいメッセージがあります。",
      "/messages/" + conversationId,
    );
    return message;
  });
}

export async function readConversation(
  userId: string,
  conversationId: string,
  messageId?: string,
) {
  const db = getDb();
  await requireThread(userId, conversationId, db);
  const [target] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        messageId ? eq(messages.id, messageId) : undefined,
      ),
    )
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(1);
  ensure(target || !messageId, 404, "メッセージが見つかりません。");
  if (!target) return;
  // DB内の精度を保ち、別タブで古いページを開いても既読の位置を戻さない。
  const at = sql`(select created_at from messages where id=${target.id})`;
  await db
    .insert(messageReads)
    .values({
      userId,
      conversationId,
      lastReadMessageId: target.id,
      lastReadAt: at,
    })
    .onConflictDoUpdate({
      target: [messageReads.conversationId, messageReads.userId],
      set: { lastReadAt: at, lastReadMessageId: target.id },
      setWhere: sql`(${messageReads.lastReadAt},coalesce(${messageReads.lastReadMessageId},'')) < (${at},${target.id})`,
    });
}
