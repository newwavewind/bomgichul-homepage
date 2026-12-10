#!/usr/bin/env node
// 배포 뒤 ISR 캐시(R2)와 엣지 캐시를 미리 채운다. 배포마다 빌드 id 가 바뀌어 캐시가 비므로,
// 처음 오는 방문자가 페이지를 새로 그리느라 기다리지 않게 주소를 한 번씩 부른다.
// 순서: 많이 찾는 페이지(warm-priority.json, site_visits 14일 방문 상위 7천 쪽, sitemap 밖 문항 상세 포함, 12-10 갱신) → sitemap 의 나머지.
// 쓰는 법: node scripts/cloudflare/warm-cache.mjs [https://www.bomgichul.com] [--concurrency 3] [--max-seconds 0] [--wait 0]
// --max-seconds 를 주면 그 시간이 지나면 멈춘다(배포 명령 안에서 쓸 때). 실패해도 늘 0 으로 끝난다.
import { readFileSync } from "node:fs";

const base = (process.argv.find(arg => arg.startsWith("http")) ?? "https://www.bomgichul.com").replace(/\/$/, "");
function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index > 0 ? Number(process.argv[index + 1]) : fallback;
}
const concurrency = option("--concurrency", 3);
const maxSeconds = option("--max-seconds", 0);
const waitSeconds = option("--wait", 0);

async function locs(url) {
  const xml = await (await fetch(url)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].trim());
}

if (waitSeconds) await new Promise(resolve => setTimeout(resolve, waitSeconds * 1000));
const ordered = new Set();
try {
  const priority = JSON.parse(readFileSync(new URL("./warm-priority.json", import.meta.url), "utf8"));
  for (const path of priority) ordered.add(base + path);
} catch (error) {
  console.warn("warm-priority.json 을 못 읽음", String(error));
}
try {
  const top = await locs(`${base}/sitemap.xml`);
  for (const loc of top) {
    if (loc.endsWith(".xml")) for (const page of await locs(loc.replace(/^https:\/\/www\.bomgichul\.com/, base))) ordered.add(page.replace(/^https:\/\/www\.bomgichul\.com/, base));
    else ordered.add(loc.replace(/^https:\/\/www\.bomgichul\.com/, base));
  }
} catch (error) {
  console.warn("sitemap 을 못 읽음", String(error));
}
const urls = [...ordered];
console.log(`${urls.length}개 주소를 동시 ${concurrency}개로 부른다${maxSeconds ? ` (최대 ${maxSeconds}초)` : ""}`);
let index = 0, done = 0, failed = 0;
const started = Date.now();
async function worker() {
  while (index < urls.length && !(maxSeconds && Date.now() - started > maxSeconds * 1000)) {
    const url = urls[index++];
    try {
      const response = await fetch(url, { headers: { "User-Agent": "bomgichul-cache-warmer" }, signal: AbortSignal.timeout(30_000) });
      await response.arrayBuffer();
      if (response.status >= 500) failed++;
    } catch {
      failed++;
    }
    if (++done % 500 === 0) console.log(`${done}/${urls.length} (5xx·실패 ${failed}, ${Math.round((Date.now() - started) / 1000)}초)`);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
console.log(`끝: ${done}개, 5xx·실패 ${failed}개, ${Math.round((Date.now() - started) / 1000)}초`);
process.exit(0);
