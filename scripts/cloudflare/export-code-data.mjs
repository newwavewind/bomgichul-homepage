#!/usr/bin/env node
// code-data.json 의 파일을 실행해 기본 내보내기 값을 JSON 으로 .r2-code-data/<경로>.json 에 쓴다.
// Cloudflare 빌드(cloudflare/code-data-loader.cjs)가 이 파일들을 R2 에서 읽는 지연 객체로 바꾼다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";


const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const { dir: CODE_DATA_DIR, files: CODE_DATA_FILES } = JSON.parse(readFileSync(path.join(root, "scripts/cloudflare/code-data.json"), "utf8"));

function assertJsonSafe(value, where) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${where}: JSON 으로 못 옮기는 수`);
    return;
  }
  if (Array.isArray(value)) return value.forEach((item, index) => assertJsonSafe(item, `${where}[${index}]`));
  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) throw new Error(`${where}.${key}: undefined 는 JSON 에서 빠진다`);
      assertJsonSafe(item, `${where}.${key}`);
    }
    return;
  }
  throw new Error(`${where}: JSON 으로 못 옮기는 값(${typeof value})`);
}

for (const file of CODE_DATA_FILES) {
  const source = readFileSync(path.join(root, file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const require = specifier => {
    throw new Error(`${file}: 타입 말고 import 가 있다(${specifier}) — code-data.mjs 에서 빼야 한다`);
  };
  vm.runInNewContext(outputText, { module, exports: module.exports, require });
  const value = module.exports.default;
  if (Object.keys(module.exports).some(key => key !== "default" && key !== "__esModule")) {
    throw new Error(`${file}: default 말고 다른 내보내기가 있다`);
  }
  // vm 의 다른 realm 객체라 JSON 으로 한 번 옮겨 이쪽 realm 값으로 확인한다.
  const json = JSON.stringify(value);
  assertJsonSafe(JSON.parse(json), file);
  const out = path.join(root, CODE_DATA_DIR, `${file}.json`);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, json);
}
console.log(`코드 데이터 ${CODE_DATA_FILES.length}개를 ${CODE_DATA_DIR}/ 에 썼다`);
