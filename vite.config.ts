import adapter from "@sveltejs/adapter-vercel";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  server: process.env.APP_ENV === "e2e" ? { watch: null, hmr: false } : {},
  resolve: {
    alias: {
      // better-auth always imports telemetry, even when telemetry is disabled.
      // The upstream telemetry package probes /proc, which breaks Vercel's
      // function tracing during build.
      "@better-auth/telemetry": fileURLToPath(
        new URL(
          "./src/lib/server/auth/better-auth-telemetry-stub.ts",
          import.meta.url,
        ),
      ),
    },
  },
  plugins: [
    tailwindcss(),
    sveltekit({
      // APIごとに認証・DB依存を複製しないよう、同じ実行設定のルートをまとめる。
      adapter: adapter(),
      preprocess: vitePreprocess(),
      alias: { $lib: "src/lib" },
    }),
  ],
});
