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
import { edgeCacheKey, FRESH_SECONDS, fromStored, FRONT_HEADER, requestUsesEdgeCache, storeIfShared } from "./edge-cache";
import { serveStatic, staticKey, type R2Bucket } from "./static-r2";

type Env = {
  BACKEND: { fetch(request: Request): Promise<Response> };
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
  return toBackend(request, env);
}

function mark(response: Response, cacheState: string): Response {
  const marked = new Response(response.body, response);
  marked.headers.set("X-Bomgichul-Origin", "cloudflare");
  marked.headers.set("X-Bomgichul-Cache", cacheState);
  marked.headers.set("X-Bomgichul-Edge", "front");
  return marked;
}

const front = {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    if (env.EDGE_CACHE === "off" || !requestUsesEdgeCache(request)) {
      return mark(await handle(request, env), "BYPASS");
    }
    const cache = (caches as unknown as { default: Cache }).default;
    const key = await edgeCacheKey(request, env.BUILD_ID ?? "dev");
    const stored = await cache.match(key);
    if (stored) {
      const { response, ageSeconds } = fromStored(stored);
      if (ageSeconds > FRESH_SECONDS) {
        // 오래됐으면 캐시 판을 주고 뒤에서 본체에 다시 물어 갈아 끼운다.
        ctx.waitUntil((async () => {
          const fresh = await handle(new Request(request.url, { headers: request.headers }), env);
          if (!(await storeIfShared(cache, key, fresh))) await cache.delete(key);
        })().catch(error => console.warn("edge cache refresh failed", String(error))));
        return mark(response, "STALE");
      }
      return mark(response, "HIT");
    }
    const response = await handle(request, env);
    ctx.waitUntil(storeIfShared(cache, key, response).catch(error => console.warn("edge cache put failed", String(error))));
    return mark(response, "MISS");
  },
};

export default front;
