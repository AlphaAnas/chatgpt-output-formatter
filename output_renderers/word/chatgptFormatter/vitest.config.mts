import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // Same alias as webpack.config.js, so tests use the same library code as the add-in.
      chatgpt_formatter_lib: path.resolve(__dirname, "../../../chatgpt_formatter_lib"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
