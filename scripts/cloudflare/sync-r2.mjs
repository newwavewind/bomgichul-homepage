#!/usr/bin/env node
// public/ 의 무거운 묶음과 data/ 를 R2 에 올린다. 바뀐 파일만 올린다(md5 기록: scripts/cloudflare/r2-manifest.json).
// 쓰는 법: node scripts/cloudflare/sync-r2.mjs [static|data|src-data|code-data|shards|all|next-static] [--dry]
// next-static 은 이번 빌드의 CSS·JS·글꼴을 static 버킷 _next/static/ 에 쌓는다(지우지 않음). 배포 뒤에도 옛 화면이 제 파일을 찾는다.
// shards 는 build-data-shards.mjs 가 만든 .r2-shards/ 를 data 버킷 shards/ 로 올린다.
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { STATIC_PREFIXES, STATIC_BUCKET, DATA_BUCKET, nextStaticKey } from "./r2-layout.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const which = process.argv[2] ?? "all";
// next-static 기록은 빌드마다 바뀌므로 git 에 넣지 않는다.
// CI(자체 호스팅 실행기)에서는 git 추적 파일(r2-manifest.json) 대신 .r2-manifest-local.json 에 누적해
// actions/checkout(clean:false) 이후에도 이미 올린 파일을 다시 올리지 않게 한다.
const manifestFile = path.join(root, which === "next-static" ? ".r2-next-static.json" : "scripts/cloudflare/r2-manifest.json");
const localManifestFile = which === "next-static" ? null : path.join(root, ".r2-manifest-local.json");
const dry = process.argv.includes("--dry");
const concurrency = Number(process.env.R2_SYNC_CONCURRENCY ?? 6);
const maxRetries = Number(process.env.R2_SYNC_RETRIES ?? 6);

const types = {
  ".pdf": "application/pdf", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".avif": "image/avif", ".json": "application/json", ".gz": "application/gzip",
  ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".txt": "text/plain; charset=utf-8", ".html": "text/html; charset=utf-8",
  ".csv": "text/csv; charset=utf-8", ".woff2": "font/woff2", ".ttf": "font/ttf",
  ".woff": "font/woff", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".wasm": "application/wasm", ".idx": "application/octet-stream", ".bin": "application/octet-stream",
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === ".DS_Store") continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

const jobs = [];
if (which === "static" || which === "all") {
  for (const prefix of STATIC_PREFIXES) {
    for (const file of walk(path.join(root, "public", prefix))) {
      jobs.push({ bucket: STATIC_BUCKET, key: path.relative(path.join(root, "public"), file).split(path.sep).join("/"), file });
    }
  }
}
if (which === "data" || which === "all") {
  for (const file of walk(path.join(root, "data"))) {
    jobs.push({ bucket: DATA_BUCKET, key: path.relative(path.join(root, "data"), file).split(path.sep).join("/"), file });
  }
}

if (which === "src-data" || which === "all") {
  // src/data/*.json 중 Cloudflare 빌드가 번들에서 빼는 것(256KB 이상, cloudflare/data-stub-loader.cjs).
  for (const file of walk(path.join(root, "src", "data"))) {
    if (!file.endsWith(".json") || statSync(file).size < 256 * 1024) continue;
    jobs.push({ bucket: DATA_BUCKET, key: "src-data/" + path.relative(path.join(root, "src", "data"), file).split(path.sep).join("/"), file });
  }
}
if (which === "code-data" || which === "all") {
  // export-code-data.mjs 결과(.r2-code-data/<경로>.json) → code-data/<경로>.json
  const dir = path.join(root, ".r2-code-data");
  if (existsSync(dir)) {
    for (const file of walk(dir)) {
      jobs.push({ bucket: DATA_BUCKET, key: "code-data/" + path.relative(dir, file).split(path.sep).join("/"), file });
    }
  }
}
if (which === "shards" || which === "all") {
  // build-data-shards.mjs 결과. 먼저 그 스크립트를 돌려야 한다.
  const shards = process.env.R2_SHARDS_DIR ? path.resolve(process.env.R2_SHARDS_DIR) : path.join(root, ".r2-shards");
  if (existsSync(shards)) {
    for (const file of walk(shards)) {
      jobs.push({ bucket: DATA_BUCKET, key: "shards/" + path.relative(shards, file).split(path.sep).join("/"), file });
    }
  } else if (which === "shards") {
    throw new Error(".r2-shards/ 가 없다. node scripts/cloudflare/build-data-shards.mjs 먼저");
  }
}

if (which === "next-static") {
  const dir = path.resolve(root, process.env.R2_NEXT_STATIC_DIR ?? ".open-next/assets/_next/static");
  if (!existsSync(dir)) throw new Error(`${dir} 가 없다. 먼저 npm run cf:build`);
  for (const file of walk(dir)) {
    jobs.push({ bucket: STATIC_BUCKET, key: nextStaticKey("_next/static/" + path.relative(dir, file).split(path.sep).join("/")), file });
  }
}

const manifest = {
  ...(existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : {}),
  ...(localManifestFile && existsSync(localManifestFile) ? JSON.parse(readFileSync(localManifestFile, "utf8")) : {}),
};
const todo = jobs.filter(job => {
  job.md5 = createHash("md5").update(readFileSync(job.file)).digest("hex");
  return manifest[`${job.bucket}/${job.key}`] !== job.md5;
});
console.log(`전체 ${jobs.length}개 중 올릴 것 ${todo.length}개 (동시 ${concurrency})`);
if (dry) process.exit(0);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const isRateLimit = err => /throttl|rate.?limit|429|10000|971|too many requests/i.test(err);

function put(job) {
  return new Promise(resolve => {
    const type = types[path.extname(job.file).toLowerCase()] ?? "application/octet-stream";
    const child = spawn("npx", ["wrangler", "r2", "object", "put", `${job.bucket}/${job.key}`,
      "--file", job.file, "--content-type", type, "--remote"], { cwd: root, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", chunk => { err += chunk; });
    child.on("close", code => resolve({ ok: code === 0, err }));
  });
}

let done = 0, failed = 0, index = 0, cooldownUntil = 0;
function save() {
  const payload = JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 0) + "\n";
  if (localManifestFile) {
    writeFileSync(localManifestFile, payload);
    if (!process.env.CI) writeFileSync(manifestFile, payload);
  } else {
    writeFileSync(manifestFile, payload);
  }
}
async function putWithBackoff(job) {
  let result = { ok: false, err: "" };
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const wait = cooldownUntil - Date.now();
    if (wait > 0) await sleep(wait);
    result = await put(job);
    if (result.ok) return result;
    if (attempt === maxRetries) break;
    const throttled = isRateLimit(result.err);
    const delayMs = throttled ? Math.min(90_000, 20_000 * (attempt + 1)) : Math.min(15_000, 2_000 * (attempt + 1));
    if (throttled) {
      const nextUntil = Date.now() + delayMs;
      if (nextUntil > cooldownUntil) {
        cooldownUntil = nextUntil;
        console.warn(`R2 API 속도 제한 감지 — ${Math.round(delayMs / 1000)}초 대기 후 재시도 (${done}/${todo.length})`);
      }
    } else {
      await sleep(delayMs);
    }
  }
  return result;
}
async function worker() {
  while (index < todo.length) {
    const job = todo[index++];
    const result = await putWithBackoff(job);
    if (result.ok) manifest[`${job.bucket}/${job.key}`] = job.md5;
    else { failed++; console.error(`실패 ${job.bucket}/${job.key}: ${result.err.slice(-300)}`); }
    if (++done % 100 === 0) { save(); console.log(`${done}/${todo.length} (실패 ${failed})`); }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
save();
console.log(`끝: ${done}개 처리, 실패 ${failed}개`);
process.exit(failed ? 1 : 0);
