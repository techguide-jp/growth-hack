import { write } from "$lib/server/community/api";
import { profileInput, saveProfile } from "$lib/server/community/activity";

export const PUT = write(profileInput, ({ userId }, data) =>
  saveProfile(userId, data),
);
