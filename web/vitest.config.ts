import { defineConfig } from "vitest/config";
import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";

loadEnv({ path: ".env.test" });
loadEnv({ path: ".env.local", override: false });

export default defineConfig({
  resolve: {
    // Mirror the `@/…` → `src/…` alias from tsconfig so unit tests can import
    // route handlers / lib modules the same way the app does.
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // tests/api/** = black-box HTTP against a running server (real Supabase).
    // tests/unit/** = white-box, self-contained (no server, mocked deps).
    include: ["tests/api/**/*.spec.ts", "tests/unit/**/*.spec.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    sequence: { shuffle: false },
    reporters: process.env.CI ? ["default", "junit"] : ["default"],
    outputFile: { junit: "tests/api/junit.xml" },
  },
});
