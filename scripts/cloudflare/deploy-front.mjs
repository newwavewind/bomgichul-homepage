#!/usr/bin/env node
// 앞단 Worker(wrangler.front.jsonc)를 배포한다. 본체를 배포한 바로 뒤에 불러야 한다(npm run cf:deploy).
// Next 16 can reuse BUILD_ID. Match the actual OpenNext deployment for the edge cache.
// 쓰는 법: node scripts/cloudflare/deploy-front.mjs [--env staging]
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const buildId = process.env.NEXT_DEPLOYMENT_ID || readFileSync(new URL("../../.next/BUILD_ID", import.meta.url), "utf8").trim();
if (!/^[\w-]{6,}$/.test(buildId)) throw new Error(`.next/BUILD_ID 가 이상하다: ${buildId}`);
const args = ["wrangler", "deploy", "-c", "wrangler.front.jsonc", "--var", `BUILD_ID:${buildId}`, ...process.argv.slice(2)];
console.log(`앞단 Worker 배포 (BUILD_ID ${buildId})`);
const result = spawnSync("npx", args, { stdio: "inherit" });
process.exit(result.status ?? 1);
