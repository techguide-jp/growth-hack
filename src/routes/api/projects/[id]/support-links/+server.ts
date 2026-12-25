import { read, write } from "$lib/server/community/api";
import { supportPanel, addSupportLink } from "$lib/server/community/support";
import { publicProject } from "$lib/server/community/access";
import { createSupportLinkInputSchema } from "$lib/shared/domain";

export const GET = read(async ({ id }) => {
  await publicProject(id);
  return (await supportPanel(id)).links;
}, "public");
export const POST = write(createSupportLinkInputSchema, ({ userId }, data) =>
  addSupportLink(userId, data),
);
