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
writeFileSync(path.join(assets, "_headers"), "/*\n  Access-Control-Allow-Origin: *\n");
// 빌드 때 미리 그린 경로(워커가 Vercel 처럼 CORS 머리를 붙일 곳). cloudflare/worker.ts 가 읽는다.
const manifest = JSON.parse(readFileSync(path.join(root, ".next/prerender-manifest.json"), "utf8"));
const routes = Object.keys(manifest.routes).filter(route => !route.includes("/_") || route === "/_not-found");
writeFileSync(path.join(root, "cloudflare/prerendered.json"), JSON.stringify(routes.sort()) + "\n");
console.log(`정적 자산에서 뺌: ${STATIC_PREFIXES.join(", ")}`);
