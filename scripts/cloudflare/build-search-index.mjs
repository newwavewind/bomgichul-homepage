#!/usr/bin/env node
// 기출 통합 검색(/search) 색인을 만든다. 운영(Cloudflare)에서 검색할 때마다 19개 시험 과목 JSON 을 다 읽던 것
// (매번 2~7초, 12-10 검수)을 작은 색인 한 파일로 바꾼다. 결과는 .r2-shards/search/index.json.gz →
// sync-r2.mjs 가 R2 데이터 버킷 shards/search/index.json.gz 로 올린다(src/lib/global-search-index.ts 가 읽는다).
// cf:build 의 build-data-shards.mjs 다음에 돈다(그 스크립트가 .r2-shards 를 비우므로).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { createJiti } from "jiti";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") }, interopDefault: true });
const search = await jiti.import(path.join(root, "src/lib/global-search.ts"));
const rows = search.buildSearchRows();
const file = search.toSearchIndexFile(rows);
const json = JSON.stringify(file);
const out = path.join(root, ".r2-shards/search/index.json.gz");
mkdirSync(path.dirname(out), { recursive: true });
const gz = gzipSync(Buffer.from(json), { level: 9 });
writeFileSync(out, gz);
console.log(`검색 색인: 문항 ${rows.length}개, JSON ${(json.length / 1048576).toFixed(1)}MB(글자), gz ${(gz.length / 1048576).toFixed(1)}MB → ${path.relative(root, out)}`);
