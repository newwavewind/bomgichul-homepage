/* eslint-disable @typescript-eslint/no-require-imports -- webpack 로더는 CommonJS 다 */
// Cloudflare 빌드에서만 쓰는 번들 로더(next.config.ts 의 turbopack.rules·webpack 규칙).
// src/data/**/*.json 과 data/**/*.json 을 번들에 넣지 않고, 요청 전에 R2 에서 읽어 둔 값을 꺼내는 지연 객체로 바꾼다.
// 워커 크기 한도(압축 10MB) 때문이다. 자세한 흐름은 src/lib/data-store/state.ts.
const path = require("node:path");

// 이보다 작은 JSON(목록표·설정 등)은 그대로 번들에 둔다. 모듈을 불러올 때 바로 읽는 곳이 있어서이고, 크기 이득도 없다.
// vitest.cf-data.config.ts·scripts/cloudflare/sync-r2.mjs 와 같은 값.
const INLINE_BELOW_BYTES = 256 * 1024;

module.exports = function dataStubLoader(source) {
  const text = String(source);
  const file = this.resourcePath;
  const root = process.cwd();
  const srcData = path.join(root, "src", "data") + path.sep;
  const rootData = path.join(root, "data") + path.sep;
  let key = null;
  if (file.startsWith(srcData)) key = file.slice(srcData.length).split(path.sep).join("/");
  else if (file.startsWith(rootData)) key = "@data/" + file.slice(rootData.length).split(path.sep).join("/");
  if (!key || Buffer.byteLength(text) < INLINE_BELOW_BYTES) return `export default ${text};\n`;
  const kind = text.trimStart()[0] === "[" ? "array" : "object";
  const lazy = path.join(root, "src", "lib", "data-store", "lazy.ts");
  let relative = path.relative(path.dirname(file), lazy).split(path.sep).join("/");
  if (!relative.startsWith(".")) relative = `./${relative}`;
  return `import { lazyData } from ${JSON.stringify(relative)};\nexport default lazyData(${JSON.stringify(key)}, ${JSON.stringify(kind)});\n`;
};
