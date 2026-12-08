// Cloudflare 빌드에서만 쓰는 Turbopack 로더(next.config.ts 의 turbopack.rules).
// src/data/**/*.json 을 번들에 넣지 않고, R2 에서 읽어 둔 값을 꺼내는 지연 객체로 바꾼다.
// 워커 크기 한도(압축 10MB) 때문이다. 자세한 흐름은 src/lib/data-store/state.ts.
const path = require("node:path");

// 이보다 작은 JSON(목록표·설정 등 43개, 모두 합쳐 1.3MB)은 그대로 번들에 둔다.
// 모듈을 불러올 때 바로 읽는 곳이 있어서이고, 크기 이득도 없다. vitest.cf-data.config.ts 와 같은 값.
const INLINE_BELOW_BYTES = 256 * 1024;

module.exports = function dataStubLoader(source) {
  const file = this.resourcePath;
  if (Buffer.byteLength(String(source)) < INLINE_BELOW_BYTES) return `export default ${String(source)};\n`;
  const marker = `${path.sep}src${path.sep}data${path.sep}`;
  const at = file.lastIndexOf(marker);
  if (at < 0) throw new Error(`data-stub-loader: src/data 밖의 파일 ${file}`);
  const key = file.slice(at + marker.length).split(path.sep).join("/");
  const first = String(source).trimStart()[0];
  const kind = first === "[" ? "array" : "object";
  let lazy = path.relative(path.dirname(file), path.join(file.slice(0, at), "src", "lib", "data-store", "lazy.ts"));
  lazy = lazy.split(path.sep).join("/");
  if (!lazy.startsWith(".")) lazy = `./${lazy}`;
  return `import { lazyData } from ${JSON.stringify(lazy)};\nexport default lazyData(${JSON.stringify(key)}, ${JSON.stringify(kind)});\n`;
};
