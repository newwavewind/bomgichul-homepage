// 엣지 캐시: 누구에게나 같은 페이지(빌드 때 그린 페이지·ISR)를 Cloudflare 지역 캐시(Cache API)에 두고 바로 내보낸다.
// Vercel CDN 의 x-vercel-cache HIT 와 같은 역할이다.
//
// 지키는 것
// - 로그인한 요청(Supabase 쿠키 sb-…, Authorization)은 캐시를 읽지도 쓰지도 않는다.
// - Next 가 공유 캐시를 허락한 응답(Cache-Control 에 s-maxage, private·no-store 없음, Set-Cookie 없음, 200)만 넣는다.
//   Next 는 쿠키·사용자에 따라 달라지는 페이지에는 s-maxage 를 주지 않는다.
// - /api/·/_next/ 는 다루지 않는다.
// - 신선도: 넣은 지 FRESH_SECONDS 가 지나면 캐시 판을 바로 주고 뒤에서 Next 에 다시 물어 갈아 끼운다(stale-while-revalidate).
//   Next 의 ISR(revalidate)·revalidatePath 결과는 그다음 갈아 끼울 때 들어온다.
// - 배포할 때마다 캐시 열쇠가 바뀐다(버전 id).

export const FRESH_SECONDS = 60;
/** 앞단 Worker(front.ts)가 본체로 넘기는 요청에 다는 머리. 본체는 이 머리가 있으면 자기 엣지 캐시를 건너뛴다. */
export const FRONT_HEADER = "x-bomgichul-front";
const VARY_HEADERS = ["rsc", "next-router-prefetch", "next-router-segment-prefetch", "next-router-state-tree", "next-url"];
const STORED_AT = "x-edge-stored-at";

/** 이 요청은 엣지 캐시를 쓸 수 있는가(로그인·사용자별 요청은 아니다). */
export function requestUsesEdgeCache(request: Request): boolean {
  if (request.method !== "GET") return false;
  if (request.headers.has("authorization")) return false;
  // ISR 다시 그리기 요청(OpenNext 큐가 x-prerender-revalidate 로 부른다)은 반드시 Next 까지 가야 한다.
  if (request.headers.has("x-prerender-revalidate") || request.headers.has("x-isr")) return false;
  const cookie = request.headers.get("cookie") ?? "";
  if (/(?:^|;\s*)sb-[^=;]*=/.test(cookie)) return false;
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/auth/")) return false;
  return true;
}

/** Next 응답을 공유 캐시에 둘 수 있는가. 둘 수 있으면 Cache API 보관 초(s-maxage)를, 아니면 0. */
export function sharedCacheSeconds(response: Response): number {
  if (response.status !== 200) return 0;
  if (response.headers.has("set-cookie")) return 0;
  const cacheControl = (response.headers.get("cache-control") ?? "").toLowerCase();
  if (/\b(private|no-store|no-cache)\b/.test(cacheControl)) return 0;
  const match = /\bs-maxage=(\d+)/.exec(cacheControl);
  if (!match) return 0;
  return Math.min(Number(match[1]), 31536000);
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/** 캐시 열쇠: 주소 + RSC 관련 머리(Next 의 Vary) + 배포 버전. */
export async function edgeCacheKey(request: Request, version: string): Promise<Request> {
  const url = new URL(request.url);
  const parts = VARY_HEADERS.map(name => `${name}=${request.headers.get(name) ?? ""}`).join("\n");
  url.searchParams.set("__edge", `${version}.${(await sha256(parts)).slice(0, 24)}`);
  return new Request(url.toString(), { method: "GET" });
}

type CacheLike = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

/** 보관용 사본: Cache API 만료는 보관 초로, 원래 Cache-Control 은 그대로 둔다. */
export function toStored(response: Response, seconds: number, now = Date.now()): Response {
  const stored = new Response(response.body, response);
  stored.headers.set("x-edge-cache-control", response.headers.get("cache-control") ?? "");
  // 열쇠에 이미 RSC 머리를 넣었으므로 Vary 는 보관 때 빼 두고 꺼낼 때 되살린다.
  const vary = response.headers.get("vary");
  if (vary !== null) stored.headers.set("x-edge-vary", vary);
  stored.headers.delete("vary");
  stored.headers.set("cache-control", `public, max-age=${seconds}`);
  stored.headers.set(STORED_AT, String(now));
  return stored;
}

/** 캐시에서 꺼낸 응답을 방문자에게 줄 꼴로(원래 Cache-Control 되살림). */
export function fromStored(stored: Response): { response: Response; ageSeconds: number } {
  const response = new Response(stored.body, stored);
  const original = stored.headers.get("x-edge-cache-control");
  if (original !== null) response.headers.set("cache-control", original);
  response.headers.delete("x-edge-cache-control");
  const vary = stored.headers.get("x-edge-vary");
  if (vary !== null) response.headers.set("vary", vary);
  response.headers.delete("x-edge-vary");
  const storedAt = Number(stored.headers.get(STORED_AT)) || 0;
  response.headers.delete(STORED_AT);
  response.headers.delete("age");
  return { response, ageSeconds: storedAt ? (Date.now() - storedAt) / 1000 : Infinity };
}

export async function storeIfShared(cache: CacheLike, key: Request, response: Response): Promise<boolean> {
  const seconds = sharedCacheSeconds(response);
  if (!seconds) return false;
  await cache.put(key, toStored(response.clone(), seconds));
  return true;
}
