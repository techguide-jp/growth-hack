import { and, desc, eq } from "drizzle-orm";
import { getDb } from "$lib/server/db";
import {
  helpWanted,
  joinRequests,
  projectMembers,
  users,
  conversations,
  conversationMembers,
  projects,
} from "$lib/server/db/schema";
import type {
  CreateHelpWantedInput,
  CreateJoinRequestInput,
} from "$lib/shared/domain";
import { ensure, memberCondition, publicProject, ownerProject } from "./access";
import { notify } from "./notifications";

export async function collaboration(
  projectId: string,
  userId?: string,
  owner = false,
) {
  const db = getDb();
  const [openings, requests, members] = await Promise.all([
    db
      .select()
      .from(helpWanted)
      .where(eq(helpWanted.projectId, projectId))
      .orderBy(desc(helpWanted.createdAt)),
    userId
      ? db
          .select({
            id: joinRequests.id,
            message: joinRequests.message,
            status: joinRequests.status,
            applicantId: users.id,
            name: users.displayName,
          })
          .from(joinRequests)
          .innerJoin(users, eq(users.id, joinRequests.applicantUserId))
          .where(
            and(
              eq(joinRequests.projectId, projectId),
              owner ? undefined : eq(joinRequests.applicantUserId, userId),
            ),
          )
          .orderBy(desc(joinRequests.updatedAt))
      : [],
    db
      .select({
        role: projectMembers.memberRole,
        id: users.id,
        name: users.displayName,
      })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, projectId)),
  ]);
  return {
    openings,
    requests,
    members,
    member: owner || members.some((m) => m.id === userId),
  };
}

export async function createOpening(
  userId: string,
  input: CreateHelpWantedInput,
) {
  await ownerProject(input.projectId, userId);
  const [row] = await getDb()
    .insert(helpWanted)
    .values({ id: crypto.randomUUID(), ...input })
    .returning();
  return row;
}
export async function changeOpening(
  userId: string,
  id: string,
  input: Partial<Omit<CreateHelpWantedInput, "projectId">>,
) {
  const [row] = await getDb()
    .select()
    .from(helpWanted)
    .where(eq(helpWanted.id, id));
  ensure(row, 404, "募集が見つかりません。");
  await ownerProject(row.projectId, userId);
  await getDb()
    .update(helpWanted)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(helpWanted.id, id));
}
export async function requestJoin(
  userId: string,
  input: CreateJoinRequestInput,
) {
  return getDb().transaction(async (tx) => {
    const { projectId, message } = input;
    const project = await publicProject(projectId, tx);
    const [member] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), memberCondition(userId)));
    ensure(!member, 409, "すでに参加しています。");
    const [opening] = await tx
      .select()
      .from(helpWanted)
      .where(
        and(eq(helpWanted.projectId, projectId), eq(helpWanted.status, "open")),
      )
      .limit(1)
      .for("share");
    ensure(opening, 409, "現在は募集していません。");
    const [result] = await tx
      .insert(joinRequests)
      .values({
        id: crypto.randomUUID(),
        applicantUserId: userId,
        projectId,
        message,
      })
      .onConflictDoUpdate({
        target: [joinRequests.projectId, joinRequests.applicantUserId],
        set: { message, status: "pending", updatedAt: new Date() },
        setWhere: eq(joinRequests.status, "rejected"),
      })
      .returning();
    ensure(result, 409, "すでに申請済みです。");
    await notify(
      tx,
      [project.ownerUserId],
      userId,
      "comment",
      "参加申請が届きました。",
      "/projects/" + projectId + "?tab=help",
    );
    return result;
  });
}

export function decideJoin(
  userId: string,
  id: string,
  status: "approved" | "rejected",
) {
  return getDb().transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(joinRequests)
      .where(eq(joinRequests.id, id));
    ensure(request, 404, "申請が見つかりません。");
    const { projectId, applicantUserId } = request;
    await ownerProject(projectId, userId, tx);
    const [updated] = await tx
      .update(joinRequests)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(joinRequests.id, id), eq(joinRequests.status, "pending")))
      .returning();
    ensure(updated, 409, "処理済みの申請です。");
    if (status === "approved") {
      await tx
        .insert(projectMembers)
        .values({
          projectId,
          userId: applicantUserId,
          memberRole: "contributor",
        })
        .onConflictDoNothing();
      const threads = await tx
        .select({ id: conversations.id })
        .from(conversations)
        .where(
          and(
            eq(conversations.projectId, projectId),
            eq(conversations.type, "project"),
          ),
        );
      if (threads.length)
        await tx
          .insert(conversationMembers)
          .values(
            threads.map((thread) => ({
              conversationId: thread.id,
              userId: applicantUserId,
            })),
          )
          .onConflictDoNothing();
    }
    await notify(
      tx,
      [applicantUserId],
      userId,
      "comment",
      status === "approved"
        ? "参加が承認されました。"
        : "参加申請が見送られました。",
      "/projects/" + projectId + "?tab=help",
    );
    return updated;
  });
}

export function openProjects() {
  return getDb()
    .select({
      id: helpWanted.id,
      projectId: projects.id,
      title: helpWanted.title,
      project: projects.title,
      skills: helpWanted.skills,
    })
    .from(helpWanted)
    .innerJoin(projects, eq(projects.id, helpWanted.projectId))
    .where(and(eq(helpWanted.status, "open"), eq(projects.status, "published")))
    .orderBy(desc(helpWanted.createdAt))
    .limit(5);
}
