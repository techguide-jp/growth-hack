import { read, write, pageNumber } from "$lib/server/community/api";
import { projectReviews, saveReview } from "$lib/server/community/social";
import { publicProject } from "$lib/server/community/access";
import { createReviewInputSchema } from "$lib/shared/domain";

export const GET = read(async ({ id, query }) => {
  await publicProject(id);
  return projectReviews(id, pageNumber(query));
}, "public");
export const POST = write(createReviewInputSchema, ({ userId }, data) =>
  saveReview(userId, data),
);
