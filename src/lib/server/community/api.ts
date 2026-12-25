import { json, type RequestEvent, type RequestHandler } from "@sveltejs/kit";
import { z } from "zod";
import { CommunityError, ensure } from "./access";

type Context = { id: string; query: URLSearchParams; userId: string };
export const pageNumber = (query: URLSearchParams) =>
  Math.max(1, Math.min(100000, Math.floor(Number(query.get("page")) || 1)));
const context = (event: RequestEvent): Context => ({
  id: event.params.id ?? "",
  query: event.url.searchParams,
  userId: event.locals.user?.id ?? "",
});

function handle(
  run: (event: RequestEvent) => Promise<unknown>,
  auth: "public" | "member" | "admin",
): RequestHandler {
  return async (event) => {
    try {
      if (auth !== "public") {
        ensure(event.locals.user, 401, "ログインしてください。");
        ensure(event.locals.isOnboarded, 403, "初期設定を完了してください。");
        if (auth === "admin")
          ensure(
            event.locals.user.role === "admin",
            403,
            "管理者のみ操作できます。",
          );
      }
      const result = await run(event);
      return json(result ?? { ok: true }, {
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch (err) {
      if (err instanceof CommunityError)
        return json({ message: err.message }, { status: err.status });
      throw err;
    }
  };
}
export const read = (
  fn: (ctx: Context) => Promise<unknown>,
  auth: "public" | "member" | "admin" = "member",
) => handle((event) => fn(context(event)), auth);
export function write<T extends z.ZodType>(
  schema: T,
  fn: (ctx: Context, input: z.output<T>) => Promise<unknown>,
  role: "member" | "admin" = "member",
) {
  return handle(async (event) => {
    const raw = await event.request.text();
    let body: unknown;
    try {
      body = raw.trim() ? JSON.parse(raw) : {};
    } catch {
      throw new CommunityError(400, "JSON形式で送信してください。");
    }
    const ctx = context(event);
    const parsed = schema.safeParse(
      event.route.id?.startsWith("/api/projects/[id]/") &&
        body &&
        typeof body === "object"
        ? { ...body, projectId: ctx.id }
        : body,
    );
    ensure(
      parsed.success,
      400,
      parsed.error?.issues[0]?.message ?? "入力を確認してください。",
    );
    return fn(ctx, parsed.data);
  }, role);
}
export const action = (fn: (ctx: Context) => Promise<unknown>) =>
  handle((event) => fn(context(event)), "member");
