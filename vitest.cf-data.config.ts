// Cloudflare 빌드처럼 src/data/*.json 을 지연 객체로 바꿔 놓고 도는 시험.
// npx vitest run -c vitest.cf-data.config.ts
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = path.join(root, "src", "data") + path.sep;
const lazyModule = path.join(root, "src", "lib", "data-store", "lazy.ts");

function cloudflareDataStubs(): Plugin {
  const prefix = "\0cf-data:";
  return {
    name: "cloudflare-data-stubs",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!source.endsWith(".json")) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || !resolved.id.startsWith(dataDir)) return null;
      // cloudflare/data-stub-loader.cjs 와 같게 작은 JSON 은 그대로 둔다.
      if (statSync(resolved.id).size < 256 * 1024) return null;
      return prefix + resolved.id + ".cfdata.js";
    },
    load(id) {
      if (!id.startsWith(prefix)) return null;
      const file = id.slice(prefix.length, -".cfdata.js".length);
      const key = file.slice(dataDir.length).split(path.sep).join("/");
      const kind = readFileSync(file, "utf8").trimStart().startsWith("[") ? "array" : "object";
      return `import { lazyData } from ${JSON.stringify(lazyModule)};\nexport default lazyData(${JSON.stringify(key)}, ${JSON.stringify(kind)});\n`;
    },
  };
}

export default defineConfig({
  plugins: [cloudflareDataStubs()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/lib/data-store/empty-module.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.cf-data.test.ts"],
    testTimeout: 120_000,
  },
});
