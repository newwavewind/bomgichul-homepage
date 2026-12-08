#!/usr/bin/env node
// data/ 의 큰 JSON 묶음을 Cloudflare 워커가 조금씩 읽도록 조각낸다(워커 메모리 128MB).
// 결과는 .r2-shards/ 에 쓰고, sync-r2.mjs 가 R2 비공개 버킷의 shards/ 아래로 올린다.
// 해시는 src/lib/server-data.ts 의 shardOf 와 같아야 한다. 조각 수도 그쪽 호출부와 같아야 한다.
// data/ 를 고치면 이 스크립트를 다시 돌리고 sync-r2.mjs 를 돌린다.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const data = path.join(root, "data");
const out = path.join(root, ".r2-shards");

export const SHARD_COUNTS = {
  "exam-source-previews": 256,
  "history-records": 64,
  "pc-pro-glossary": 16,
  "pc-pro-glossary-labels": 32,
  "pc-pro-question-traps": 64,
};
const STUDY_PARTS = ["cells", "cellExams", "choices", "traps", "law", "ox", "audio", "originals"];

function shardOf(key, count) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return String(hash % count).padStart(3, "0");
}

const readGz = file => JSON.parse(gunzipSync(readFileSync(path.join(data, file))).toString("utf8"));
let written = 0;
function write(relative, value) {
  const file = path.join(out, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, gzipSync(Buffer.from(JSON.stringify(value)), { level: 9 }));
  written++;
}
function writeShards(name, entries, count) {
  const shards = new Map();
  for (const [key, value] of entries) {
    const shard = shardOf(key, count);
    if (!shards.has(shard)) shards.set(shard, {});
    shards.get(shard)[key] = value;
  }
  // 빈 조각도 써 둔다(없는 키를 찾을 때 404 대신 빈 묶음).
  for (let index = 0; index < count; index++) {
    const shard = String(index).padStart(3, "0");
    write(`${name}/${shard}.json.gz`, shards.get(shard) ?? {});
  }
}

rmSync(out, { recursive: true, force: true });

// 1) 법령 원문 미리보기(41MB) — 키별
writeShards("exam-source-previews", Object.entries(readGz("exam-source-previews.json.gz")), SHARD_COUNTS["exam-source-previews"]);

// 2) 한국사 사료 기록(18MB) — `${kind}:${id}`
{
  const records = readGz("history-library/records.json.gz");
  writeShards("history-records", [
    ...records.sources.map(item => [`sources:${item.id}`, item]),
    ...records.people.map(item => [`people:${item.id}`, item]),
  ], SHARD_COUNTS["history-records"]);
}

// 3) Pro 용어 사전 — 과목마다, 문항(href)별로 readPcGlossary 가 돌려줄 모양 그대로
for (const name of readdirSync(path.join(data, "pc-pro-glossary"))) {
  if (!name.endsWith(".json.gz") || name === "labels.json.gz") continue;
  const scope = name.replace(/\.json\.gz$/, "");
  const book = readGz(`pc-pro-glossary/${name}`);
  const entries = Object.entries(book.entries).map(([href, terms]) => {
    const list = Object.values(terms).flat();
    const urls = new Set(list.flatMap(term => term.references?.map(reference => reference.url) ?? []));
    return [href, {
      terms,
      sources: Object.fromEntries([...urls].map(url => [url, book.sources[url] ?? null])),
      related: Object.fromEntries(list.flatMap(entry =>
        Object.hasOwn(book.related, entry.term) ? [[entry.term, book.related[entry.term]]] : [])),
    }];
  });
  writeShards(`pc-pro-glossary/${scope}`, entries, SHARD_COUNTS["pc-pro-glossary"]);
}

// 4) 용어 꼬리표(문항별)
writeShards("pc-pro-glossary-labels", Object.entries(readGz("pc-pro-glossary/labels.json.gz")), SHARD_COUNTS["pc-pro-glossary-labels"]);

// 5) 문항별 함정 — `${scope}|${href}`
{
  const catalog = readGz("pc-pro-question-traps.json.gz");
  writeShards("pc-pro-question-traps", Object.entries(catalog).flatMap(([scope, byHref]) =>
    Object.entries(byHref).map(([href, traps]) => [`${scope}|${href}`, traps])), SHARD_COUNTS["pc-pro-question-traps"]);
}

// 6) Pro 학습 묶음 — 과목마다 항목(cells·choices·…)을 따로
for (const name of readdirSync(path.join(data, "pc-pro-study"))) {
  if (!name.endsWith(".json.gz")) continue;
  const scope = name.replace(/\.json\.gz$/, "");
  const study = readGz(`pc-pro-study/${name}`);
  const unknown = Object.keys(study).filter(key => !STUDY_PARTS.includes(key));
  if (unknown.length) throw new Error(`pc-pro-study/${name} 에 모르는 항목: ${unknown.join(", ")} — STUDY_PARTS 와 study.ts 를 함께 고칠 것`);
  for (const part of STUDY_PARTS) {
    if (Object.hasOwn(study, part)) write(`pc-pro-study/${scope}/${part}.json.gz`, study[part]);
  }
}

console.log(`조각 ${written}개를 ${path.relative(root, out)}/ 에 썼다`);
