import { and, desc, eq, or, sql } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  projects,
  supportLinks,
  supportRecords,
  users,
  auditLogs,
} from "$lib/server/db/schema";
import type {
  CreateSupportLinkInput,
  CreateSupportRecordInput,
} from "$lib/shared/domain";
import { ensure, publicProject, ownerProject, type Tx } from "./access";
import { notify } from "./notifications";

function log(
  tx: Tx,
  actorUserId: string,
  action: string,
  targetId: string,
  projectId: string,
) {
  return tx.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId,
    action,
    targetType: "support_record",
    targetId,
    metadata: { projectId },
  });
}

export async function addSupportLink(
  userId: string,
  input: CreateSupportLinkInput,
) {
  await ownerProject(input.projectId, userId);
  const [link] = await getDb()
    .insert(supportLinks)
    .values({ ...input, id: crypto.randomUUID() })
    .returning();
  return link;
}
export async function removeSupportLink(userId: string, id: string) {
  const [link] = await getDb()
    .select()
    .from(supportLinks)
    .where(eq(supportLinks.id, id));
  ensure(link, 404, "リンクが見つかりません。");
  await ownerProject(link.projectId, userId);
  await getDb().delete(supportLinks).where(eq(supportLinks.id, id));
}

export async function createSupport(
  userId: string,
  input: CreateSupportRecordInput,
) {
  return getDb().transaction(async (tx) => {
    const project = await publicProject(input.projectId, tx);
    ensure(
      project.ownerUserId !== userId,
      403,
      "自分の作品への支援は記録できません。",
    );
    const id = crypto.randomUUID();
    const [record] = await tx
      .insert(supportRecords)
      .values({ ...input, id, supporterUserId: userId })
      .returning();
    await log(tx, userId, "create", id, input.projectId);
    await notify(
      tx,
      [project.ownerUserId],
      userId,
      "support",
      "支援記録の受領を確認してください。",
      "/dashboard#support",
    );
    return record;
  });
}

type Decision = "confirmed" | "cancelled" | "rejected";
const decisions = {
  confirmed: "受領が確認されました。",
  cancelled: "支援記録が取り消されました。",
  rejected: "支援記録が却下されました。",
};
export async function decideSupport(
  userId: string,
  id: string,
  status: Decision,
) {
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ record: supportRecords, owner: projects.ownerUserId })
      .from(supportRecords)
      .innerJoin(projects, eq(projects.id, supportRecords.projectId))
      .where(eq(supportRecords.id, id));
    ensure(row, 404, "支援記録が見つかりません。");
    const cancel = status === "cancelled";
    ensure(
      (cancel ? row.record.supporterUserId : row.owner) === userId,
      403,
      "この支援記録は操作できません。",
    );
    const now = new Date();
    const [updated] = await tx
      .update(supportRecords)
      .set({
        status,
        updatedAt: now,
        ownerConfirmedAt: status === "confirmed" ? now : null,
      })
      .where(
        and(
          eq(supportRecords.id, id),
          eq(supportRecords.status, "awaiting_owner"),
        ),
      )
      .returning();
    ensure(updated, 409, "処理済みの支援記録です。");
    await log(tx, userId, status, id, row.record.projectId);
    await notify(
      tx,
      [cancel ? row.owner : row.record.supporterUserId],
      userId,
      "support",
      decisions[status],
      "/dashboard#support",
    );
    return updated;
  });
}

export async function supportPanel(projectId: string, viewer?: string) {
  const db = getDb();
  const [links, records] = await Promise.all([
    db.select().from(supportLinks).where(eq(supportLinks.projectId, projectId)),
    db
      .select({
        id: supportRecords.id,
        name: users.displayName,
        amountJpy: supportRecords.amountJpy,
        message: supportRecords.message,
        createdAt: supportRecords.createdAt,
        status: supportRecords.status,
        supporterUserId: supportRecords.supporterUserId,
      })
      .from(supportRecords)
      .innerJoin(users, eq(users.id, supportRecords.supporterUserId))
      .innerJoin(projects, eq(projects.id, supportRecords.projectId))
      .where(
        and(
          eq(supportRecords.projectId, projectId),
          or(
            eq(supportRecords.status, "confirmed"),
            viewer ? eq(projects.ownerUserId, viewer) : undefined,
            viewer ? eq(supportRecords.supporterUserId, viewer) : undefined,
          ),
        ),
      )
      .orderBy(desc(supportRecords.createdAt)),
  ]);
  const total = records.reduce(
    (sum, row) => sum + (row.status === "confirmed" ? row.amountJpy : 0),
    0,
  );
  return { links, records, total };
}
export function mySupport(userId: string, type?: string | null) {
  return getDb()
    .select({
      record: supportRecords,
      ownerId: projects.ownerUserId,
      title: sql<string>`case when ${projects.status}='published' or ${projects.ownerUserId}=${userId} then ${projects.title} else '非公開の作品' end`,
      projectStatus: projects.status,
      name: users.displayName,
    })
    .from(supportRecords)
    .innerJoin(projects, eq(projects.id, supportRecords.projectId))
    .innerJoin(users, eq(users.id, supportRecords.supporterUserId))
    .where(
      or(
        type === "supported" ? undefined : eq(projects.ownerUserId, userId),
        type === "received"
          ? undefined
          : eq(supportRecords.supporterUserId, userId),
      ),
    )
    .orderBy(desc(supportRecords.createdAt));
}
