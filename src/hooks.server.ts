import { waitUntil } from "@vercel/functions";
import { json } from "@sveltejs/kit";
import { postingRule, allowPosting } from "$lib/server/community/limits";
import { deliver, deliveryConfig } from "$lib/server/community/outbox";
import { building } from "$app/env";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { auth } from "$lib/auth";
import { isUserOnboarded } from "$lib/server/account-settings";
import type { SessionUser } from "$lib/shared/session";

function normalizeSessionUser(
  user: typeof auth.$Infer.Session.user,
): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.image ?? null,
    role: user.role === "admin" ? "admin" : "user",
  };
}

function isAuthRequest(pathname: string) {
  const basePath = auth.options.basePath || "/api/auth";
  const normalizedBasePath = basePath.endsWith("/") ? basePath : `${basePath}/`;

  return pathname === basePath || pathname.startsWith(normalizedBasePath);
}

export const handle: Handle = async ({ event, resolve }) => {
  if (building) {
    return resolve(event);
  }

  if (isAuthRequest(event.url.pathname)) {
    return auth.handler(event.request);
  }

  const session = await auth.api.getSession({
    headers: event.request.headers,
    asResponse: false,
  });

  if (session?.session && session.user) {
    event.locals.user = normalizeSessionUser(session.user);
    event.locals.session = {
      id: session.session.id,
      expiresAt: session.session.expiresAt.toISOString(),
    };
    event.locals.isOnboarded = await isUserOnboarded(session.user.id);
  } else {
    event.locals.user = null;
    event.locals.session = null;
    event.locals.isOnboarded = false;
  }

  const path = event.url.pathname.replace(/\/$/, "");
  const write =
    ["POST", "PATCH", "PUT", "DELETE"].includes(event.request.method) &&
    path.startsWith("/api/");
  if (write && event.locals.user) {
    const origin = event.request.headers.get("origin");
    if (origin && origin !== event.url.origin)
      return json({ message: "送信元を確認してください。" }, { status: 403 });
    const rule = postingRule(path);
    if (rule && !(await allowPosting(event.locals.user.id, ...rule)))
      return json(
        { message: "送信が続いています。1分ほど待ってからお試しください。" },
        { status: 429, headers: { "Retry-After": "60" } },
      );
  }
  const response = await resolve(event);
  if (write && response.ok && event.locals.user && deliveryConfig()) {
    waitUntil(
      deliver(100).catch(() => console.error("notification_worker_failed")),
    );
  }
  return response;
};

export const handleError: HandleServerError = ({ event, error, kind }) => {
  if (kind !== "unknown" && error.status < 500) return;
  const reference = crypto.randomUUID();

  console.error("request_failed", {
    reference,
    route: event.route.id,
    kind: error instanceof Error ? error.name : "unknown",
  });
  return {
    message: "処理中にエラーが発生しました。お問い合わせ番号 " + reference,
  };
};
