#!/usr/bin/env node
// OpenNext 빌드가 public/ 을 통째로 .open-next/assets 에 복사한다.
// R2 로 옮긴 묶음(r2-layout.mjs)은 워커 정적 자산에서 뺀다. 워커(cloudflare/worker.ts)가 같은 주소로 R2 에서 내보낸다.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { STATIC_PREFIXES } from "./r2-layout.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const assets = path.join(root, ".open-next/assets");
if (!existsSync(assets)) throw new Error(".open-next/assets 가 없다. 먼저 opennextjs-cloudflare build");
for (const prefix of STATIC_PREFIXES) {
  rmSync(path.join(assets, prefix), { recursive: true, force: true });
}
// Vercel CDN 처럼 정적 파일에도 Access-Control-Allow-Origin: * 를 붙인다(Workers 정적 자산의 _headers).
// 이름에 내용 해시가 든 /_next/static 은 브라우저가 오래 보관하게 한다(되살린 탭이 CSS 를 다시 찾지 않게).
writeFileSync(path.join(assets, "_headers"), `/*
  Access-Control-Allow-Origin: *
  X-Bomgichul-Origin: cloudflare
/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
`);
// Vercel 과 CORS 머리를 맞추는 데 쓰는 경로 정보. cloudflare/worker.ts 가 읽는다.
// - static: 빌드 때 그리고 다시 그리지 않는 페이지(Vercel 이 정적 파일로 내보내 Access-Control-Allow-Origin: * 를 붙인다)
// - routes: 모든 경로 패턴(어느 것에도 안 맞는 주소의 404 는 Vercel 이 정적 404 로 내보낸다)
const prerender = JSON.parse(readFileSync(path.join(root, ".next/prerender-manifest.json"), "utf8"));
const routesManifest = JSON.parse(readFileSync(path.join(root, ".next/routes-manifest.json"), "utf8"));
const info = {
  static: Object.entries(prerender.routes)
    // 파일 꼴 경로(rss.xml·sitemap.xml)는 다시 그려도 Vercel 이 정적 파일처럼 머리를 단다.
    .filter(([route, value]) => (value.initialRevalidateSeconds === false || /\.[a-z]+$/.test(route)) && !route.startsWith("/_"))
    .map(([route]) => route).sort(),
  routes: [...routesManifest.staticRoutes, ...routesManifest.dynamicRoutes]
    .filter(route => !route.page.startsWith("/_")).map(route => route.regex),
};
writeFileSync(path.join(root, "cloudflare/route-info.json"), JSON.stringify(info) + "\n");
console.log(`정적 자산에서 뺌: ${STATIC_PREFIXES.join(", ")}`);
