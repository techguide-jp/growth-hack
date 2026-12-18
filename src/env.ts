import { defineEnvVars } from "@sveltejs/kit/env";

const optionalString = (value: string | undefined) => value;

export const variables = defineEnvVars({
  ADMIN_EMAILS: { schema: optionalString },
  APP_ENV: { schema: optionalString },
  BETTER_AUTH_SECRET: { schema: optionalString },
  BETTER_AUTH_URL: { schema: optionalString },
  DATABASE_URL: { schema: optionalString },
  GITHUB_CLIENT_ID: { schema: optionalString },
  GITHUB_CLIENT_SECRET: { schema: optionalString },
  GOOGLE_CLIENT_ID: { schema: optionalString },
  GOOGLE_CLIENT_SECRET: { schema: optionalString },
});
