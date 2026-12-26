// 앞단 Worker(bomgichul-homepage-edge). www.bomgichul.com/* 경로가 여기로 온다.
//
// 왜 따로 두나: Next 본체(bomgichul-homepage-cf)는 묶음이 41MB 라 새 격리가 뜰 때(차가운 시작) 0.5~0.9초가 붙는다.
// 엣지 캐시에 있는 페이지까지 그 시간을 기다리지 않게, 캐시 확인·R2 정적 파일·정적 자산은 이 작은 Worker 가 맡고
// 캐시에 없을 때만 서비스 바인딩(BACKEND)으로 본체를 부른다.
//
// 지키는 것
// - 캐시 규칙은 본체가 쓰던 cloudflare/edge-cache.ts 를 그대로 쓴다(로그인·API·/_next/ 는 캐시하지 않음).
// - 캐시 열쇠의 버전은 본체 빌드 id(BUILD_ID, 배포 때 scripts/cloudflare/deploy-front.mjs 가 넣는다).
// - 본체로 넘길 때 FRONT_HEADER 를 달아 본체가 같은 응답을 두 번 캐시하지 않게 한다.
// - 되돌리기: 대시보드 Workers 경로 www.bomgichul.com/* 의 Worker 를 bomgichul-homepage-cf 로 바꾸면 끝(본체는 혼자서도 그대로 돈다).
import { edgeCacheKey, freshSecondsFor, fromStored, FRONT_HEADER, httpsRedirect, requestUsesEdgeCache, requestUsesPageKv, sharedCacheSeconds, toStored, withMetadataCaching } from "./edge-cache";
import { serveStatic, staticKey, type R2Bucket } from "./static-r2";

type KvNamespace = {
  getWithMetadata(key: string, options: { type: "arrayBuffer"; cacheTtl?: number }): Promise<{ value: ArrayBuffer | null; metadata: PageMeta | null }>;
  put(key: string, value: ArrayBuffer, options: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
};
type PageMeta = { t: number; h: [string, string][] };
type Env = {
  BACKEND: { fetch(request: Request): Promise<Response> };
  /** 데이터센터를 가리지 않는 페이지 저장소(엣지 캐시 다음 층). 없으면 이 층을 건너뛴다. */
  PAGE_KV?: KvNamespace;
  STATIC_BUCKET?: R2Bucket;
  /** 본체 빌드 id(.next/BUILD_ID). 엣지 캐시 열쇠에 넣는다. */
  BUILD_ID?: string;
  /** "off" 면 엣지 캐시를 쓰지 않는다 */
  EDGE_CACHE?: string;
};
type Ctx = { waitUntil(promise: Promise<unknown>): void };

function toBackend(request: Request, env: Env): Promise<Response> {
  const forwarded = new Request(request);
  forwarded.headers.set(FRONT_HEADER, "1");
  return env.BACKEND.fetch(forwarded);
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.hostname === "bomgichul.com") {
    url.hostname = "www.bomgichul.com";
    return Response.redirect(url.toString(), 308);
  }
  const key = staticKey(url.pathname);
  if (key) {
    const response = await serveStatic(request, key, env.STATIC_BUCKET);
    if (response) return response;
  }
  return withMetadataCaching(request, await toBackend(request, env));
}

function mark(response: Response, cacheState: string): Response {
  const marked = new Response(response.body, response);
  marked.headers.set("X-Bomgichul-Origin", "cloudflare");
  marked.headers.set("X-Bomgichul-Cache", cacheState);
  // Next 내부 머리(미들웨어가 넘긴 쿠키 사본). Vercel 은 밖으로 내지 않는다.
  marked.headers.delete("x-middleware-set-cookie");
  marked.headers.set("X-Bomgichul-Edge", "front");
  // 공유 HTML(s-maxage)은 이미 Worker 캐시·KV가 엣지 보관을 맡는다.
  // 브라우저·통신사 프록시에 s-maxage=1년 / stale-while-revalidate=30일이 그대로 내려가면
  // iOS Safari 가 배포 전 옛 HTML 을 재사용해 깨진 CSS 를 부른다. 최종 응답은 항상 max-age=0 으로 재검증시킨다.
  const contentType = marked.headers.get("content-type") ?? "";
  const cacheControl = marked.headers.get("cache-control") ?? "";
  if (
    contentType.includes("text/html") &&
    /\bs-maxage=/.test(cacheControl) &&
    !/\b(?:no-cache|no-store|private)\b/i.test(cacheControl)
  ) {
    marked.headers.set("cache-control", "public, no-cache, max-age=0, must-revalidate");
  }
  return marked;
}

// ---------------------------------------------------------------------------
// 전 세계 공용 층(Workers KV)
// Cache API 는 데이터센터(HKG·NRT·SIN…)마다 따로라, 다른 곳에서 채운 페이지도 처음엔 본체(41MB, 차가운 시작 1~2초)를 깨운다.
// 한 번 그린 공유 가능 페이지를 KV 에도 두어, 어느 데이터센터든 본체 없이 내준다(배포 뒤 미리 채우기도 한 번이면 된다).
// 열쇠는 엣지 캐시 열쇠(주소+RSC 머리+빌드 id)의 sha256 이라 배포하면 새 열쇠를 쓴다. 전역 사본은 3일 뒤 만료된다.
// ---------------------------------------------------------------------------
const KV_TTL_SECONDS = 3 * 24 * 3600;
const KV_MAX_BYTES = 20 * 1024 * 1024;
/** KV 에 함께 두는 응답 머리(메타데이터 1KB 한도 안). link 헤더는 HTML <head> 에 이미 있으므로 제외해 1KB 초과 탈락을 막는다. */
const KV_HEADERS = ["content-type", "cache-control", "vary", "x-nextjs-cache", "access-control-allow-origin", "content-language"];

async function kvKeyOf(cacheKey: Request): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cacheKey.url));
  return "p:" + [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function pageKvKey(request: Request, env: Env, cacheKey: Request): Promise<string> | undefined {
  if (env.PAGE_KV && requestUsesPageKv(request)) return kvKeyOf(cacheKey);
}

async function readKv(env: Env, kvKey: string): Promise<{ response: Response; storedAt: number } | null> {
  if (!env.PAGE_KV) return null;
  try {
    const { value, metadata } = await env.PAGE_KV.getWithMetadata(kvKey, { type: "arrayBuffer", cacheTtl: 60 });
    if (!value || !metadata?.t || !Array.isArray(metadata.h)) return null;
    return { response: new Response(value, { status: 200, headers: metadata.h }), storedAt: metadata.t };
  } catch (error) {
    console.warn("page kv read failed", String(error));
    return null;
  }
}

/** 지역 캐시에는 응답을 흘려보낸다. 전역 사본을 만드는 경우에만 본문을 메모리에 읽는다. */
async function storeShared(env: Env, cache: Cache, cacheKey: Request, response: Response, kvKey?: string): Promise<boolean> {
  const seconds = sharedCacheSeconds(response);
  if (!seconds) return false;
  const now = Date.now();
  if (!kvKey || !env.PAGE_KV) {
    await cache.put(cacheKey, toStored(response, seconds, now));
    return true;
  }
  const body = await response.arrayBuffer();
  const copy = new Response(body, response);
  await cache.put(cacheKey, toStored(copy, seconds, now));
  if (body.byteLength <= KV_MAX_BYTES) {
    const h = KV_HEADERS.flatMap(name => {
      const value = response.headers.get(name);
      return value === null ? [] : [[name, value] as [string, string]];
    });
    const metadata: PageMeta = { t: now, h };
    const serializedLen = JSON.stringify(metadata).length;
    if (serializedLen < 1000) {
      await env.PAGE_KV.put(kvKey, body, { expirationTtl: KV_TTL_SECONDS, metadata }).catch(error => console.warn("page kv put failed", String(error)));
    } else {
      console.warn("page kv metadata too large", serializedLen, cacheKey.url);
    }
  }
  return true;
}

function refreshInBackground(request: Request, env: Env, ctx: Ctx, cache: Cache, cacheKey: Request, knownKvKey?: string) {
  ctx.waitUntil((async () => {
    const kvKey = knownKvKey ?? await pageKvKey(request, env, cacheKey);
    // 다른 지역이 이미 갱신했다면 그 사본으로 지역 캐시를 채운다.
    if (!knownKvKey && kvKey) {
      const global = await readKv(env, kvKey);
      if (global && Date.now() - global.storedAt <= freshSecondsFor(request.url, global.response) * 1000) {
        const seconds = sharedCacheSeconds(global.response);
        if (seconds) {
          await cache.put(cacheKey, toStored(global.response, seconds, global.storedAt));
          return;
        }
      }
    }
    const fresh = await handle(new Request(request.url, { headers: request.headers }), env);
    if (!(await storeShared(env, cache, cacheKey, fresh, kvKey))) await cache.delete(cacheKey);
  })().catch(error => console.warn("edge cache refresh failed", String(error))));
}

function hasAuthCredentials(request: Request): boolean {
  if (request.headers.has("authorization")) return true;
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)sb-[^=;]*=/.test(cookie);
}

/** 비로그인 게스트의 빈 인증 API 응답을 41MB 본체 Worker 를 깨우지 않고 0.1ms 만에 반환한다. */
function guestApiShortCircuit(request: Request): Response | null {
  if (request.method !== "GET" || hasAuthCredentials(request)) return null;
  const url = new URL(request.url);
  const privateHeaders = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "private, no-store",
  };
  if (url.pathname === "/api/me") {
    return new Response(
      JSON.stringify({ user: null, conversations: [], unreadNotifications: 0 }),
      { status: 200, headers: privateHeaders },
    );
  }
  if (url.pathname === "/api/personal-home") {
    return new Response(
      JSON.stringify({ nickname: null, data: null }),
      { status: 200, headers: privateHeaders },
    );
  }
  if (url.pathname === "/api/notifications/unread-count") {
    return new Response(
      JSON.stringify({ unreadCount: 0 }),
      { status: 200, headers: privateHeaders },
    );
  }
  if (url.pathname === "/api/exam/subject-extras" && url.searchParams.get("subject")) {
    return new Response(
      JSON.stringify({ bookmarkCount: 0, noteCount: 0 }),
      { status: 200, headers: privateHeaders },
    );
  }
  return null;
}

const ARCHIVE_FILE_PREFIX = "/api/archive-file/";
const DEFAULT_SUPABASE_URL = "https://dedanykawvrxpnmzanuk.supabase.co";

/**
 * 공개 기출 PDF(/api/archive-file/*)를 Cloudflare 엣지 캐시(Cache API)로 스트리밍해
 * 반복 다운로드 시 Supabase Storage 이그레스($0.09/GB)와 본체 Worker 깨우기를 모두 막는다.
 */
async function serveArchivePdf(request: Request, ctx: Ctx): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(ARCHIVE_FILE_PREFIX)) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const rel = url.pathname.slice(ARCHIVE_FILE_PREFIX.length);
  let decoded: string;
  try {
    decoded = decodeURIComponent(rel);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }
  const hasTraversal = (value: string) =>
    !value ||
    value.startsWith("/") ||
    value.includes("..") ||
    value.includes("\\") ||
    value.includes("\0") ||
    /(?:^|\/)\.(?:\/|$)/.test(value);
  if (hasTraversal(decoded)) {
    return new Response("Bad Request", { status: 400 });
  }
  try {
    const twice = decodeURIComponent(decoded);
    if (twice !== decoded && hasTraversal(twice)) {
      return new Response("Bad Request", { status: 400 });
    }
  } catch {
    // 1회 디코딩된 문자열의 리터럴 '%' 는 그대로 허용한다.
  }
  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: "GET" });
  const hit = await cache.match(cacheKey);
  if (hit) {
    return mark(
      request.method === "HEAD" ? new Response(null, hit) : hit,
      "HIT",
    );
  }
  const upstream = await fetch(`${DEFAULT_SUPABASE_URL}/storage/v1/object/public/archive/${rel}`);
  if (!upstream.ok) {
    return mark(new Response("Not Found", { status: upstream.status }), "BYPASS");
  }
  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("content-type") ?? "application/pdf");
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);
  headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("X-Content-Type-Options", "nosniff");
  const fresh = new Response(upstream.body, { status: 200, headers });
  ctx.waitUntil(cache.put(cacheKey, fresh.clone()).catch(() => {}));
  return mark(request.method === "HEAD" ? new Response(null, fresh) : fresh, "MISS");
}

const front = {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const secure = httpsRedirect(request);
    if (secure) return mark(secure, "BYPASS");
    const archivePdf = await serveArchivePdf(request, ctx);
    if (archivePdf) return archivePdf;
    const shortCircuit = guestApiShortCircuit(request);
    if (shortCircuit) return mark(shortCircuit, "BYPASS");
    if (env.EDGE_CACHE === "off" || !requestUsesEdgeCache(request)) {
      return mark(await handle(request, env), "BYPASS");
    }
    const cache = (caches as unknown as { default: Cache }).default;
    const key = await edgeCacheKey(request, env.BUILD_ID ?? "dev");
    const stored = await cache.match(key);
    if (stored) {
      const { response, ageSeconds } = fromStored(stored);
      if (ageSeconds > freshSecondsFor(request.url, response)) {
        refreshInBackground(request, env, ctx, cache, key);
        return mark(response, "STALE");
      }
      return mark(response, "HIT");
    }
    // 이 데이터센터엔 없다 → 전 세계 공용 층
    const kvKey = await pageKvKey(request, env, key);
    const global = kvKey ? await readKv(env, kvKey) : null;
    const seconds = global ? sharedCacheSeconds(global.response) : 0;
    if (global && seconds) {
      const ageSeconds = (Date.now() - global.storedAt) / 1000;
      const isStale = ageSeconds > freshSecondsFor(request.url, global.response);
      if (isStale) {
        refreshInBackground(request, env, ctx, cache, key, kvKey);
      } else {
        // 전역 사본의 시각을 그대로 써 지역마다 신선도를 같게 판정한다.
        ctx.waitUntil(cache.put(key, toStored(global.response.clone(), seconds, global.storedAt)).catch(() => {}));
      }
      return mark(global.response, isStale ? "KV-STALE" : "KV");
    }
    const response = await handle(request, env);
    ctx.waitUntil(storeShared(env, cache, key, response.clone(), kvKey).catch(error => console.warn("edge cache put failed", String(error))));
    return mark(response, "MISS");
  },
};

export default front;
