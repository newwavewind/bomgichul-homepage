// Cloudflare Workers 진입점. OpenNext 가 만든 .open-next/worker.js 를 감싸서
// 1) bomgichul.com → www.bomgichul.com 리다이렉트(vercel.json 에 있던 것)
// 2) public/ 의 무거운 묶음(exam-print 등)을 원래 주소 그대로 R2(STATIC_BUCKET)에서 내보내기
// 3) /_next/image 가 R2 로 옮긴 그림도 찾게 ASSETS 를 감싸기
// 4) 매시간 cron(/api/cron/chat) — vercel.json crons 를 옮긴 것
// 을 맡는다. Vercel 빌드와는 상관없다.
// @ts-expect-error: OpenNext 빌드(.open-next) 뒤에 생긴다.
import { default as openNext } from "../.open-next/worker.js";
import { STATIC_PREFIXES } from "../scripts/cloudflare/r2-layout.mjs";
import { isPublicExamVisible } from "../src/lib/public-exam-visibility";
import { edgeCacheKey, FRESH_SECONDS, fromStored, requestUsesEdgeCache, storeIfShared } from "./edge-cache";
import { dataStoreState, peekData, rememberData, type DataRequestScope } from "../src/lib/data-store/state";
// scripts/cloudflare/data-groups.mjs 가 cf:build 때 만든다.
import dataGroups from "./data-groups.json";
import codeData from "../scripts/cloudflare/code-data.json";
// scripts/cloudflare/prune-assets.mjs 가 cf:build 때 .next 의 manifest 에서 만든다.
import routeInfo from "./route-info.json";

// @ts-expect-error: OpenNext 빌드(.open-next) 뒤에 생긴다.
export { DOQueueHandler, DOShardedTagCache } from "../.open-next/worker.js";

type R2Range = { offset?: number; length?: number; suffix?: number };
type R2ObjectBody = {
  body: ReadableStream;
  size: number;
  httpEtag: string;
  uploaded: Date;
  range?: R2Range;
  writeHttpMetadata(headers: Headers): void;
};
type R2Bucket = {
  get(key: string, options?: { range?: Headers; onlyIf?: Headers }): Promise<R2ObjectBody | { httpEtag: string } | null>;
};
type R2TextBucket = {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
};
type Env = {
  ASSETS: { fetch(input: Request | URL | string, init?: RequestInit): Promise<Response> };
  STATIC_BUCKET?: R2Bucket;
  DATA_BUCKET?: R2TextBucket;
  DATA_CACHE_MB?: string;
  CRON_SECRET?: string;
  CRON_ENABLED?: string;
  CF_VERSION_METADATA?: { id: string };
  /** "off" 면 엣지 캐시를 쓰지 않는다(문제 때 바로 끄는 스위치, wrangler.jsonc vars) */
  EDGE_CACHE?: string;
  [key: string]: unknown;
};
type Ctx = { waitUntil(promise: Promise<unknown>): void; passThroughOnException?(): void };

const prefixes = new Set<string>(STATIC_PREFIXES);
// /exam/... 은 페이지 주소(app/exam)와 겹친다. 확장자가 있는 파일 주소만 R2 로 보낸다.
const fileLike = /\.[a-z0-9]{2,5}$/i;

function staticKey(pathname: string): string | null {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const key = decoded.replace(/^\/+/, "");
  const first = key.split("/", 1)[0];
  if (!prefixes.has(first) || key === first) return null;
  if (key.includes("..") || key.includes("\\")) return null;
  if (first === "exam" && !fileLike.test(key)) return null;
  return key;
}

function notFound() {
  return new Response("Not Found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
}

async function serveStatic(request: Request, key: string, env: Env): Promise<Response | null> {
  if (key === "exam/history" || key.startsWith("exam/history/")) {
    if (!isPublicExamVisible("history")) {
      return new Response("Not Found", {
        status: 404,
        headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
      });
    }
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const bucket = env.STATIC_BUCKET;
  if (!bucket) return null;

  const object = await bucket.get(key, { range: request.headers, onlyIf: request.headers });
  if (!object) return key.startsWith("exam/") ? null : notFound();

  const headers = new Headers();
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  // Vercel 이 public/ 파일에 주던 것과 같게(같은 이름 파일이 바뀌어도 옛 판이 남지 않게).
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Allow-Origin", "*");

  if (!("body" in object)) {
    // onlyIf(If-None-Match 등) 조건이 맞아 본문이 없다.
    return new Response(null, { status: 304, headers });
  }
  object.writeHttpMetadata(headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/octet-stream");

  let status = 200;
  const range = object.range;
  if (request.headers.has("range") && range) {
    let start = 0;
    let end = object.size - 1;
    if (range.suffix !== undefined) {
      start = Math.max(0, object.size - range.suffix);
    } else {
      start = range.offset ?? 0;
      if (range.length !== undefined) end = Math.min(object.size - 1, start + range.length - 1);
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${object.size}`);
    headers.set("Content-Length", String(end - start + 1));
    status = 206;
  } else {
    headers.set("Content-Length", String(object.size));
  }
  return new Response(request.method === "HEAD" ? null : object.body, { status, headers });
}

function withStaticAssets(env: Env): Env {
  const assets = env.ASSETS;
  return {
    ...env,
    ASSETS: {
      async fetch(input: Request | URL | string, init?: RequestInit) {
        const request = input instanceof Request ? input : new Request(input, init);
        const key = staticKey(new URL(request.url).pathname);
        if (key) {
          const response = await serveStatic(new Request(request.url, { method: "GET" }), key, env);
          if (response) return response;
        }
        return assets.fetch(request);
      },
    },
  };
}

// ---------------------------------------------------------------------------
// src/data/*.json 미리 읽기(src/lib/data-store/state.ts 머리말 참고)
// ---------------------------------------------------------------------------
const dataState = dataStoreState();
dataState.mode = "workers";
const inflight = new Map<string, Promise<unknown>>();
/** 경로 앞부분(최대 세 마디) → 그 경로가 썼던 묶음. 이 격리 안에서 배운다. */
const learned = new Map<string, Set<string>>();
const MAX_ATTEMPTS = 8;
const groups = dataGroups as Record<string, string[]>;

/** 못 꺼낸 묶음과 같은 폴더의 묶음(시험 하나의 과목들)을 함께 고른다. */
function withSiblings(keys: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const key of keys) {
    out.add(key);
    if (key.startsWith("@code/")) {
      // 공인중개사 개념 .ts 데이터 여섯 개는 src/lib/concepts.ts 가 함께 쓴다.
      for (const file of codeData.files) out.add(`@code/${file}`);
      continue;
    }
    const group = key.includes("/") && !key.startsWith("@") ? key.slice(0, key.lastIndexOf("/")) : "";
    for (const sibling of groups[group] ?? []) out.add(sibling);
  }
  return out;
}

function routePrefix(url: URL): string {
  return url.pathname.split("/").filter(Boolean).slice(0, 3).join("/");
}

/** 이 경로에서 쓸 것 같은 묶음: 같은 앞부분(세 마디)이 배운 것, 없으면 두 마디가 같은 경로들이 배운 것의 합. */
function knownKeysFor(prefix: string): Set<string> {
  const exact = learned.get(prefix);
  if (exact?.size) return exact;
  const family = prefix.split("/").slice(0, 2).join("/");
  const union = new Set<string>();
  if (!family) return union;
  for (const [other, keys] of learned) {
    if (other === family || other.startsWith(`${family}/`)) for (const key of keys) union.add(key);
  }
  return union;
}

async function loadData(key: string, env: Env, scope: DataRequestScope) {
  const found = peekData(key);
  if (found) {
    scope.loaded.set(key, found.value);
    return;
  }
  let pending = inflight.get(key);
  if (!pending) {
    pending = (async () => {
      // "@data/…" 는 data/ 를 그대로 올린 자리, "@code/…" 는 code-data/, 나머지는 src-data/ (scripts/cloudflare/sync-r2.mjs)
      const r2Key = key.startsWith("@data/")
        ? key.slice(6)
        : key.startsWith("@code/")
          ? `code-data/${key.slice(6)}.json`
          : `src-data/${key}`;
      const object = await env.DATA_BUCKET?.get(r2Key);
      if (!object) throw new Error(`R2 에 ${r2Key} 가 없다(npm run cf:sync-r2)`);
      const text = await object.text();
      const value = JSON.parse(text);
      rememberData(key, value, text.length);
      return value;
    })().finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  scope.loaded.set(key, await pending);
}

function learn(prefix: string, keys: Iterable<string>, fromStore = false) {
  let known = learned.get(prefix);
  if (!known) {
    if (learned.size > 2000) learned.delete(learned.keys().next().value as string);
    known = new Set();
    learned.set(prefix, known);
  }
  for (const key of keys) {
    if (!known.has(key) && !fromStore) learnedDirty = true;
    known.add(key);
  }
}

// 배운 경로별 묶음을 R2 에 남겨, 새로 뜬 격리(차가운 시작)도 첫 요청부터 미리 읽게 한다(다시 그리기 줄임).
const LEARNED_KEY = "runtime/learned-routes.json";
let learnedLoaded: Promise<void> | undefined;
let learnedDirty = false;
let learnedSavedAt = 0;

function loadLearned(env: Env): Promise<void> {
  return learnedLoaded ??= (async () => {
    const object = await env.DATA_BUCKET?.get(LEARNED_KEY);
    if (!object) return;
    const saved = JSON.parse(await object.text()) as Record<string, string[]>;
    for (const [prefix, keys] of Object.entries(saved)) learn(prefix, keys, true);
  })().catch(error => console.warn("learned routes load failed", String(error)));
}

function saveLearned(env: Env, ctx: Ctx) {
  if (!learnedDirty || Date.now() - learnedSavedAt < 30_000 || !env.DATA_BUCKET) return;
  learnedDirty = false;
  learnedSavedAt = Date.now();
  const bucket = env.DATA_BUCKET;
  ctx.waitUntil((async () => {
    // 다른 격리가 남긴 것과 합친다(겹쳐 써서 조금 잃어도 다시 배운다).
    const object = await bucket.get(LEARNED_KEY);
    const merged: Record<string, string[]> = object ? JSON.parse(await object.text()) : {};
    for (const [prefix, keys] of learned) merged[prefix] = [...new Set([...(merged[prefix] ?? []), ...keys])];
    await bucket.put(LEARNED_KEY, JSON.stringify(merged), { httpMetadata: { contentType: "application/json" } });
  })().catch(error => console.warn("learned routes save failed", String(error))));
}

/**
 * Vercel 과 응답 머리를 맞춘다(기능에는 영향 없음).
 * - Vercel CDN 은 정적 파일·빌드 때 그린 정적 페이지·어느 경로에도 안 맞는 404 에 Access-Control-Allow-Origin: * 를 붙이고,
 *   요청 때 그리는 페이지(ISR 포함)·API 에는 붙이지 않는다(경로 정보는 cf:build 가 만든 route-info.json).
 * - Vercel 은 라우팅 단계(미들웨어·next.config) 리다이렉트에 Content-Type: text/plain 을 단다.
 *   OpenNext 서버 함수 응답(x-opennext)은 라우트 처리기에서 나온 것이라 그대로 둔다.
 */
const staticPages = new Set<string>(routeInfo.static);
const routePatterns = routeInfo.routes.map(pattern => new RegExp(pattern));

function decodePath(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function withCors(request: Request, response: Response): Response {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (response.status >= 300 && response.status < 400 && !response.headers.has("Content-Type") &&
      !response.headers.has("x-opennext")) {
    response.headers.set("Content-Type", "text/plain");
  }
  if (response.headers.has("Access-Control-Allow-Origin")) return response;
  const url = new URL(request.url);
  const path = decodePath(url.pathname).replace(/(.)\/$/, "$1");
  const lastSegment = path.split("/").pop() ?? "";
  const staticPage = !url.search && staticPages.has(path);
  const unmatched = response.status === 404 && !/\.[a-z0-9]{2,5}$/i.test(lastSegment) &&
    !routePatterns.some(pattern => pattern.test(path));
  if (staticPage || unmatched) response.headers.set("Access-Control-Allow-Origin", "*");
  return response;
}

/**
 * Next 처리기를 요청 범위 안에서 돌린다. 미리 읽지 않은 묶음을 만나면(본문 끝까지 다 받은 뒤 확인)
 * 그 묶음을 읽고 다시 처리한다. 본문을 다 받아야 알 수 있어 응답을 한 번 모은다.
 */
async function withData(request: Request, env: Env, ctx: Ctx, run: (request: Request) => Promise<Response>): Promise<Response> {
  await loadLearned(env);
  try {
    return await withDataInner(request, env, run);
  } finally {
    saveLearned(env, ctx);
  }
}

async function withDataInner(request: Request, env: Env, run: (request: Request) => Promise<Response>): Promise<Response> {
  const budget = Number(env.DATA_CACHE_MB);
  if (budget > 0) dataState.budgetBytes = budget * 1024 * 1024;
  const prefix = routePrefix(new URL(request.url));
  // 시도마다 misses 를 새로 둔다(앞 시도의 늦은 캐시 쓰기가 자기 misses 를 보도록). loaded 는 함께 쓴다.
  const loaded = new Map<string, unknown>();
  let scope: DataRequestScope = { loaded, misses: new Set() };
  const known = knownKeysFor(prefix);
  // GET·HEAD 는 여러 번, 나머지(POST 등)는 한 번만 다시 한다. 앱 API 는 데이터를 먼저 읽고 나서 쓰므로
  // 첫 시도가 데이터에서 멈췄다면 쓰기 전에 멈춘 것이다.
  const replayable = request.method === "GET" || request.method === "HEAD";
  const started = Date.now();
  if (known?.size) {
    // GET 은 ISR 캐시에서 바로 나가는 일이 많아(데이터가 필요 없음) 메모리에 이미 있는 묶음만 붙인다.
    // 실제로 그릴 때 모자라면 아래에서 읽고 다시 처리한다. POST 등은 다시 하기를 아끼려고 모두 미리 읽는다.
    const keys = replayable ? [...known].filter(key => peekData(key)) : [...known];
    // 없어진 묶음(데이터 배치가 바뀐 경우)이 있어도 요청은 계속한다.
    await Promise.allSettled(keys.map(key => loadData(key, env, scope)));
  }
  const preloadMs = Date.now() - started;
  for (let attempt = 1; ; attempt++) {
    const copy = attempt < MAX_ATTEMPTS ? request.clone() : request;
    scope = { loaded, misses: new Set() };
    dataState.orphanMisses.clear();
    const current = scope;
    const response = await dataState.als.run(current, () => run(copy));
    const body = response.body ? await dataState.als.run(current, () => response.arrayBuffer()) : null;
    const misses = withSiblings([...current.misses, ...dataState.orphanMisses]);
    if (!misses.size) {
      const done = withCors(request, new Response(body, response));
      done.headers.append("Server-Timing", `data;dur=${preloadMs}, render;dur=${Date.now() - started - preloadMs};desc="${attempt}"`);
      return done;
    }
    learn(prefix, misses);
    console.warn(`data miss ${request.method} ${prefix} (${attempt}): ${[...misses].join(", ")}`);
    if (attempt >= MAX_ATTEMPTS || (!replayable && attempt >= 2)) return withCors(request, new Response(body, response));
    // 모자란 묶음과 함께, 이 경로(또는 같은 갈래)가 전에 쓴 묶음을 한꺼번에 읽어 다시 처리 횟수를 줄인다.
    const toLoad = new Set([...misses, ...knownKeysFor(prefix)]);
    await Promise.allSettled([...toLoad].map(key => loadData(key, env, current)));
  }
}

async function handle(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(request.url);
  if (url.hostname === "bomgichul.com") {
    url.hostname = "www.bomgichul.com";
    return Response.redirect(url.toString(), 308);
  }
  const key = staticKey(url.pathname);
  if (key) {
    const response = await serveStatic(request, key, env);
    if (response) return response;
  }
  const nextEnv = withStaticAssets(env);
  return withData(request, env, ctx, attempt => openNext.fetch(attempt, nextEnv, ctx));
}

/** 엣지 캐시를 거쳐 처리한다(cloudflare/edge-cache.ts). */
async function handleWithEdgeCache(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (env.EDGE_CACHE === "off" || !requestUsesEdgeCache(request)) {
    const response = await handle(request, env, ctx);
    return mark(response, "BYPASS");
  }
  const cache = (caches as unknown as { default: Cache }).default;
  const key = await edgeCacheKey(request, env.CF_VERSION_METADATA?.id ?? "dev");
  const stored = await cache.match(key);
  if (stored) {
    const { response, ageSeconds } = fromStored(stored);
    if (ageSeconds > FRESH_SECONDS) {
      // 오래됐으면 캐시 판을 주고 뒤에서 갈아 끼운다.
      ctx.waitUntil((async () => {
        const fresh = await handle(new Request(request.url, { headers: request.headers }), env, ctx);
        if (!(await storeIfShared(cache, key, fresh))) await cache.delete(key);
      })().catch(error => console.warn("edge cache refresh failed", String(error))));
      return mark(response, "STALE");
    }
    return mark(response, "HIT");
  }
  const response = await handle(request, env, ctx);
  ctx.waitUntil(storeIfShared(cache, key, response).catch(error => console.warn("edge cache put failed", String(error))));
  return mark(response, "MISS");
}

function mark(response: Response, cacheState: string): Response {
  // 전환 뒤 어느 쪽이 응답했는지 확인용(정적 자산은 _headers 가 같은 머리를 단다).
  const marked = new Response(response.body, response);
  marked.headers.set("X-Bomgichul-Origin", "cloudflare");
  marked.headers.set("X-Bomgichul-Cache", cacheState);
  return marked;
}

const worker = {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    return handleWithEdgeCache(request, env, ctx);
  },

  async scheduled(controller: { cron: string; scheduledTime: number }, env: Env, ctx: Ctx) {
    // 시험 배포가 운영 데이터를 Vercel cron 과 겹쳐 두 번 처리하지 않게, 전환 때 비밀 값 CRON_ENABLED=1 을 넣어야 돈다.
    // (비밀 값은 배포해도 지워지지 않는다. 끄려면 npx wrangler secret delete CRON_ENABLED)
    if (env.CRON_ENABLED !== "1") {
      console.log(`cron ${controller.cron} 건너뜀: CRON_ENABLED 가 없다(전환 전)`);
      return;
    }
    const secret = typeof env.CRON_SECRET === "string" ? env.CRON_SECRET : "";
    if (!secret) {
      console.warn("CRON_SECRET 이 없어 /api/cron/chat 을 건너뜀");
      return;
    }
    const request = new Request("https://www.bomgichul.com/api/cron/chat", {
      headers: { Authorization: `Bearer ${secret}`, "User-Agent": "cloudflare-cron" },
    });
    const nextEnv = withStaticAssets(env);
    const response = await withData(request, env, ctx, attempt => openNext.fetch(attempt, nextEnv, ctx));
    console.log(`cron ${controller.cron} /api/cron/chat → ${response.status}`);
  },
};

export default worker;
