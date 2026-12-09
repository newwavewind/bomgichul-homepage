#!/usr/bin/env node
// 배포 뒤 ISR 캐시(R2)를 미리 채운다. 배포마다 빌드 id 가 바뀌어 ISR 캐시가 비므로,
// 처음 오는 방문자가 페이지를 새로 그리느라 기다리지 않게 sitemap 의 주소를 천천히 한 번씩 부른다.
// 쓰는 법: node scripts/cloudflare/warm-cache.mjs [https://www.bomgichul.com] [--concurrency 3]
const base = (process.argv.find(arg => arg.startsWith("http")) ?? "https://www.bomgichul.com").replace(/\/$/, "");
const concurrencyIndex = process.argv.indexOf("--concurrency");
const concurrency = concurrencyIndex > 0 ? Number(process.argv[concurrencyIndex + 1]) : 3;

async function locs(url) {
  const xml = await (await fetch(url)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].trim());
}

const top = await locs(`${base}/sitemap.xml`);
const pages = new Set();
for (const loc of top) {
  if (loc.endsWith(".xml")) for (const page of await locs(loc.replace(/^https:\/\/www\.bomgichul\.com/, base))) pages.add(page);
  else pages.add(loc);
}
const urls = [...pages].map(url => url.replace(/^https:\/\/www\.bomgichul\.com/, base));
console.log(`${urls.length}개 주소를 동시 ${concurrency}개로 부른다`);
let index = 0, done = 0, failed = 0;
const started = Date.now();
async function worker() {
  while (index < urls.length) {
    const url = urls[index++];
    try {
      const response = await fetch(url, { headers: { "User-Agent": "bomgichul-cache-warmer" } });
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
