import { write } from "$lib/server/community/api";
import { decideJoin } from "$lib/server/community/collaboration";
import { z } from "zod";

export const PATCH = write(
  z.object({ status: z.enum(["approved", "rejected"]) }),
  ({ userId, id }, data) => decideJoin(userId, id, data.status),
);
