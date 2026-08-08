import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
    include: ["src/tests/**/*.spec.ts"],
    setupFiles: ["src/tests/setup.ts"],
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
});
