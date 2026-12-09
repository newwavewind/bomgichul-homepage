/* eslint-disable @typescript-eslint/no-require-imports -- webpack 로더는 CommonJS 다 */
// Cloudflare 빌드에서만 쓰는 webpack 로더. scripts/cloudflare/code-data.json 의 .ts 데이터 파일을
// R2(code-data/<경로>.json)에서 읽는 지연 객체로 바꾼다. 값은 export-code-data.mjs 가 미리 만든다.
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");

module.exports = function codeDataLoader() {
  const root = process.cwd();
  const relative = path.relative(root, this.resourcePath).split(path.sep).join("/");
  const json = path.join(root, ".r2-code-data", `${relative}.json`);
  if (!existsSync(json)) throw new Error(`code-data-loader: ${json} 가 없다 — node scripts/cloudflare/export-code-data.mjs 먼저`);
  const kind = readFileSync(json, "utf8").trimStart()[0] === "[" ? "array" : "object";
  const lazy = path.join(root, "src", "lib", "data-store", "lazy.ts");
  let from = path.relative(path.dirname(this.resourcePath), lazy).split(path.sep).join("/");
  if (!from.startsWith(".")) from = `./${from}`;
  return `import { lazyData } from ${JSON.stringify(from)};\nexport default lazyData(${JSON.stringify(`@code/${relative}`)}, ${JSON.stringify(kind)});\n`;
};
