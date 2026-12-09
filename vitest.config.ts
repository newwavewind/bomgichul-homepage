import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "cloudflare/**/*.test.ts"],
    // Cloudflare 데이터 시험은 따로 돈다: npx vitest run -c vitest.cf-data.config.ts
    exclude: ["**/node_modules/**", "src/**/*.cf-data.test.ts"],
  },
});
