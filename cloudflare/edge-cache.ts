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

export const FRESH_SECONDS = 1800;
const BUILD_PAGE_FRESH_SECONDS = 86400;
const STATIC_MAX_AGE = 31536000;
const MUTABLE_CONTENT_PATH = /(?:^|\/)(?:concepts|exam)(?:\/|$)/;
const AUTH_PATH = /^\/(?:auth|login|signup|onboarding|admin|profile)(?:\/|$)/;
/** 앞단 Worker(front.ts)가 본체로 넘기는 요청에 다는 머리. 본체는 이 머리가 있으면 자기 엣지 캐시를 건너뛴다. */
export const FRONT_HEADER = "x-bomgichul-front";
const VARY_HEADERS = ["rsc", "next-router-prefetch", "next-router-segment-prefetch", "next-router-state-tree", "next-url"];
const STORED_AT = "x-edge-stored-at";

/**
 * 평문 http 로 온 요청은 같은 주소의 https 로 308(12-10 검수: http 로 열면 로그인 화면까지 평문으로 나가고
 * crypto.randomUUID 가 없어 화면이 깨졌다). Cloudflare 영역 설정 「Always Use HTTPS」와 겹쳐도 해가 없다.
 * HSTS 머리는 영역 설정이 맡는다. 로컬 wrangler dev(localhost)는 건드리지 않는다.
 */
export function httpsRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.protocol !== "http:") return null;
  if (url.hostname !== "bomgichul.com" && !url.hostname.endsWith(".bomgichul.com")) return null;
  url.protocol = "https:";
  if (url.hostname === "bomgichul.com") url.hostname = "www.bomgichul.com";
  return Response.redirect(url.toString(), 308);
}

/** 이 요청은 엣지 캐시를 쓸 수 있는가(로그인·사용자별 요청은 아니다). */
export function requestUsesEdgeCache(request: Request): boolean {
  if (request.method !== "GET") return false;
  if (request.headers.has("authorization")) return false;
  // ISR 다시 그리기 요청(OpenNext 큐가 x-prerender-revalidate 로 부른다)은 반드시 Next 까지 가야 한다.
  if (request.headers.has("x-prerender-revalidate") || request.headers.has("x-isr")) return false;
  const { pathname, searchParams } = new URL(request.url);
  // 누구에게나 같은 그림·공개 과목 JSON(쿠키를 읽지 않음)은 로그인 쿠키가 있어도 캐시를 쓴다.
  if (isSharedApiPath(pathname, searchParams)) return true;
  const cookie = request.headers.get("cookie") ?? "";
  if (/(?:^|;\s*)sb-[^=;]*=/.test(cookie)) return false;
  if (GUEST_CACHEABLE_API_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || AUTH_PATH.test(pathname)) return false;
  return true;
}

/**
 * /api/ 가운데 사람과 상관없이 주소(질의)만으로 정해지는 응답. 엣지 캐시에 둔다.
 * - /api/daily-share-card: 매일 10문제 공유 카드 그림(exam·subject·date 로 정해짐, 쿠키·로그인을 읽지 않는다).
 *   그릴 때마다 4~9초·CPU 를 써서(12-10 검수) 캐시한다.
 */
export const SHARED_API_PATHS = new Set([
  "/api/daily-share-card",
  "/api/past-exam-pdfs",
  "/api/exam-sources",
  "/api/exam-track/english-study",
  "/api/exam-track/english-syntax",
  "/api/history/question-preview",
  "/api/lectures/view",
  "/api/print-exams",
  "/api/support-contact",
]);

/** 비로그인 게스트에게만 동일한 공개 JSON 을 돌려주는 API — 로그인 쿠키가 없을 때만 엣지 캐시를 쓴다. */
export const GUEST_CACHEABLE_API_PATHS = new Set([
  "/api/exam/my-memos",
]);

/** 전역 KV 사본까지 둘 정도로 키 공간이 제한된 공유 API(임의 검색어 ?q= 등은 지역 Cache API 만 사용). */
const KV_SHARED_API_PATHS = new Set([
  "/api/daily-share-card",
  "/api/exam-sources",
  "/api/exam-track/english-study",
  "/api/exam-track/english-syntax",
  "/api/print-exams",
  "/api/support-contact",
]);

export function isSharedApiPath(pathname: string, searchParams?: URLSearchParams): boolean {
  if (pathname === "/api/chat/share-catalog") {
    return (searchParams?.get("kind") ?? "subjects") !== "wrongs";
  }
  return SHARED_API_PATHS.has(pathname) || pathname.startsWith("/api/te/");
}

/** 주소가 고정된 문서와 키 공간이 제한된 공유 API 에 전역 사본을 둔다. RSC와 검색 질의별 응답은 지역 캐시에서 처리한다. */
export function requestUsesPageKv(request: Request): boolean {
  if (VARY_HEADERS.some(name => request.headers.has(name))) return false;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/te/") || KV_SHARED_API_PATHS.has(url.pathname)) return true;
  return !url.search && !url.pathname.endsWith(".rsc") && !url.pathname.startsWith("/api/");
}

/**
 * 빌드 때 정해지는 메타데이터 응답인데 Next 가 max-age=0 으로 내는 것(OG 그림·robots.txt).
 * 카카오톡·검색 수집기가 올 때마다 본체를 깨우지 않게 공유 캐시 머리로 바꾼다.
 */
const METADATA_CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const METADATA_PATHS = new Set(["/opengraph-image", "/twitter-image", "/robots.txt"]);

/** METADATA_PATHS 의 성공 응답이면 공유 캐시 머리를 단 사본을, 아니면 그대로 돌려준다. */
export function withMetadataCaching(request: Request, response: Response): Response {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (response.status !== 200 || response.headers.has("set-cookie")) return response;
  if (!METADATA_PATHS.has(new URL(request.url).pathname)) return response;
  const copy = new Response(response.body, response);
  copy.headers.set("cache-control", METADATA_CACHE_CONTROL);
  return copy;
}

/**
 * 캐시 판을 얼마 동안 그대로 줄지(초). 지나면 캐시 판을 주고 뒤에서 갈아 끼운다.
 * 빌드마다 바뀌는 정적 페이지는 길게 둔다. 기출·개념은 글·메모가 반영되는 주기를 유지한다.
 */
export function freshSecondsFor(requestUrl: string, response?: Response): number {
  const url = new URL(requestUrl);
  const sMaxAge = response ? sharedCacheSeconds(response) : 0;
  const cap = (seconds: number) => (sMaxAge > 0 ? Math.min(seconds, sMaxAge) : seconds);
  if (url.pathname === "/api/daily-share-card") {
    return cap(/^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("date") ?? "") ? 86400 : 600);
  }
  if (url.pathname.startsWith("/api/te/")) return cap(86400);
  if (METADATA_PATHS.has(url.pathname)) return cap(3600);
  if (response && !MUTABLE_CONTENT_PATH.test(url.pathname) && sMaxAge === STATIC_MAX_AGE) {
    return BUILD_PAGE_FRESH_SECONDS;
  }
  return cap(FRESH_SECONDS);
}

/** Next 응답을 공유 캐시에 둘 수 있는가. 둘 수 있으면 Cache API 보관 초(s-maxage)를, 아니면 0. */
export function sharedCacheSeconds(response: Response): number {
  if (response.status !== 200) return 0;
  if (response.headers.has("set-cookie")) return 0;
  if (/(?:^|,)\s*(?:cookie|authorization|\*)\s*(?:,|$)/i.test(response.headers.get("vary") ?? "")) return 0;
  const cacheControl = (response.headers.get("cache-control") ?? "").toLowerCase();
  if (/\b(private|no-store|no-cache)\b/.test(cacheControl)) return 0;
  const match = /\bs-maxage=(\d+)/.exec(cacheControl);
  if (!match) return 0;
  return Math.min(Number(match[1]), STATIC_MAX_AGE);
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
