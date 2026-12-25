import { dev } from "$app/env";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as env from "$app/env/private";
import * as schema from "$lib/server/db/schema";

const FALLBACK_DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:5432/growth_hach_dev";

let queryClient: ReturnType<typeof postgres> | null = null;
let dbInstance: ReturnType<typeof drizzle> | null = null;
let activeDatabaseUrl: string | null = null;

export function hasDatabaseUrl() {
  return Boolean(getConfiguredDatabaseUrl());
}

function isProductionLike() {
  return !dev || env.APP_ENV === "production";
}

function getConfiguredDatabaseUrl() {
  if (env.DATABASE_URL) {
    const databaseUrl = env.DATABASE_URL.trim();

    if (databaseUrl.length === 0) {
      return null;
    }

    try {
      const parsed = new URL(databaseUrl);
      const hasHost = parsed.hostname.length > 0;
      const hasSocketHost = parsed.searchParams.has("host");

      if (!hasHost && !hasSocketHost) {
        throw new Error(
          "DATABASE_URL must include a hostname or host query parameter.",
        );
      }

      return databaseUrl;
    } catch (error) {
      throw new Error(
        `Invalid DATABASE_URL: ${error instanceof Error ? error.message : "failed to parse database url."}`,
      );
    }
  }

  return null;
}

function getDatabaseUrl() {
  const databaseUrl = getConfiguredDatabaseUrl();

  if (databaseUrl) {
    return databaseUrl;
  }

  if (isProductionLike()) {
    throw new Error("DATABASE_URL is required in production.");
  }

  return FALLBACK_DATABASE_URL;
}

export function getDb() {
  const databaseUrl = getDatabaseUrl();

  if (!queryClient || activeDatabaseUrl !== databaseUrl) {
    queryClient = postgres(databaseUrl, {
      max: 1,
      ...(env.APP_ENV === "e2e"
        ? {
            onnotice: () => undefined,
            idle_timeout: 1,
            connect_timeout: 5,
            prepare: false,
          }
        : {}),
    });
    dbInstance = drizzle(queryClient, { schema });
    activeDatabaseUrl = databaseUrl;
  }

  return dbInstance as ReturnType<typeof drizzle>;
}
