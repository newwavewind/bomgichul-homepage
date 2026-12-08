// Cloudflare 빌드처럼 src/data/*.json 을 지연 객체로 바꿔 놓고 도는 시험.
// npx vitest run -c vitest.cf-data.config.ts
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = path.join(root, "src", "data") + path.sep;
const rootDataDir = path.join(root, "data") + path.sep;
const lazyModule = path.join(root, "src", "lib", "data-store", "lazy.ts");

const codeData = JSON.parse(readFileSync(path.join(root, "scripts/cloudflare/code-data.json"), "utf8")) as { dir: string; files: string[] };
const codeFiles = new Set(codeData.files.map(file => path.join(root, file)));

function cloudflareDataStubs(): Plugin {
  const prefix = "\0cf-data:";
  return {
    name: "cloudflare-data-stubs",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!source.endsWith(".json")) {
        // scripts/cloudflare/code-data.json 의 .ts 데이터(cloudflare/code-data-loader.cjs 와 같게)
        if (!source.includes("data/concepts/")) return null;
        const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
        return resolved && codeFiles.has(resolved.id) ? prefix + resolved.id + ".cfcode.js" : null;
      }
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || !(resolved.id.startsWith(dataDir) || resolved.id.startsWith(rootDataDir))) return null;
      // cloudflare/data-stub-loader.cjs 와 같게 작은 JSON 은 그대로 둔다.
      if (statSync(resolved.id).size < 256 * 1024) return null;
      return prefix + resolved.id + ".cfdata.js";
    },
    load(id) {
      if (!id.startsWith(prefix)) return null;
      if (id.endsWith(".cfcode.js")) {
        const file = id.slice(prefix.length, -".cfcode.js".length);
        const relative = path.relative(root, file).split(path.sep).join("/");
        const kind = readFileSync(path.join(root, codeData.dir, `${relative}.json`), "utf8").trimStart().startsWith("[") ? "array" : "object";
        return `import { lazyData } from ${JSON.stringify(lazyModule)};\nexport default lazyData(${JSON.stringify(`@code/${relative}`)}, ${JSON.stringify(kind)});\n`;
      }
      const file = id.slice(prefix.length, -".cfdata.js".length);
      const key = file.startsWith(dataDir)
        ? file.slice(dataDir.length).split(path.sep).join("/")
        : "@data/" + file.slice(rootDataDir.length).split(path.sep).join("/");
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
