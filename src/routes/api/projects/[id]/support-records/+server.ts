import { read, write } from "$lib/server/community/api";
import { supportPanel, createSupport } from "$lib/server/community/support";
import { publicProject } from "$lib/server/community/access";
import { createSupportRecordInputSchema } from "$lib/shared/domain";

export const GET = read(async ({ id, userId }) => {
  await publicProject(id);
  return supportPanel(id, userId);
}, "public");
export const POST = write(createSupportRecordInputSchema, ({ userId }, data) =>
  createSupport(userId, data),
);
