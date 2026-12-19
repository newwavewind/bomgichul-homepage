#!/usr/bin/env node
// 워커가 한 묶음을 못 꺼냈을 때 같은 폴더의 묶음을 함께 읽도록, 번들 밖으로 뺀 src/data JSON 목록을 폴더별로 적는다.
// (시험 하나의 과목 JSON 들은 같은 모듈이 한꺼번에 불러 쓰는 일이 많아, 하나씩 찾으면 다시 처리하는 횟수가 늘어난다.)
// 결과: cloudflare/data-groups.json (빌드 산출물, git 에 넣지 않음). cloudflare/worker.ts 가 읽는다.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const dataDir = path.join(root, "src", "data");
// 하나만 쓰는 일이 많은 폴더(시험별 용어 묶음)는 묶어 읽지 않는다.
const SINGLE = new Set(["glossary-first", "semusa/glossary"]);
const groups = {};
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name.endsWith(".json") && statSync(full).size >= 256 * 1024) {
      const key = path.relative(dataDir, full).split(path.sep).join("/");
      const group = key.includes("/") ? key.slice(0, key.lastIndexOf("/")) : "";
      if (!group || SINGLE.has(group)) continue;
      (groups[group] ??= []).push(key);
    }
  }
}
walk(dataDir);
for (const keys of Object.values(groups)) keys.sort();
writeFileSync(path.join(root, "cloudflare", "data-groups.json"), JSON.stringify(groups, null, 1) + "\n");
console.log(`데이터 묶음 폴더 ${Object.keys(groups).length}개를 cloudflare/data-groups.json 에 적었다`);
