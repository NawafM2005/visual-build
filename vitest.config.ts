import { defineConfig } from "vitest/config";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.test" });
loadEnv({ path: ".env.local", override: false });

export default defineConfig({
  test: {
    include: ["tests/api/**/*.spec.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    sequence: { shuffle: false },
    reporters: process.env.CI ? ["default", "junit"] : ["default"],
    outputFile: { junit: "tests/api/junit.xml" },
  },
});
