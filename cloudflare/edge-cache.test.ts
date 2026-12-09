// 엣지 캐시가 로그인·사용자별 응답을 절대 담지 않는지 못 박는 시험.
import { describe, expect, it } from "vitest";
import { edgeCacheKey, fromStored, requestUsesEdgeCache, sharedCacheSeconds, storeIfShared, toStored } from "./edge-cache";

const page = (headers: Record<string, string> = {}, init: RequestInit = {}) =>
  new Request("https://www.bomgichul.com/about", { headers, ...init });
const shared = (headers: Record<string, string> = {}, status = 200) =>
  new Response("<html>ok</html>", { status, headers: { "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000", ...headers } });

describe("요청: 로그인·사용자별 요청은 엣지 캐시를 쓰지 않는다", () => {
  it("익명 GET 페이지는 쓴다", () => {
    expect(requestUsesEdgeCache(page())).toBe(true);
    expect(requestUsesEdgeCache(page({ cookie: "bomgichul_visitor=abc; theme=light" }))).toBe(true);
  });
  it("Supabase 로그인 쿠키가 있으면 안 쓴다", () => {
    expect(requestUsesEdgeCache(page({ cookie: "sb-dedanykawvrxpnmzanuk-auth-token=xyz" }))).toBe(false);
    expect(requestUsesEdgeCache(page({ cookie: "a=1; sb-dedanykawvrxpnmzanuk-auth-token.0=xyz" }))).toBe(false);
    expect(requestUsesEdgeCache(page({ cookie: "x=1;sb-abc-auth-token-code-verifier=v" }))).toBe(false);
  });
  it("Authorization 이 있으면 안 쓴다", () => {
    expect(requestUsesEdgeCache(page({ authorization: "Bearer t" }))).toBe(false);
  });
  it("ISR 다시 그리기 요청은 안 쓴다(캐시가 가로채면 다시 그리지 못한다)", () => {
    expect(requestUsesEdgeCache(page({ "x-prerender-revalidate": "id", "x-isr": "1" }))).toBe(false);
    expect(requestUsesEdgeCache(page({ "x-isr": "1" }))).toBe(false);
  });
  it("GET 이 아니면 안 쓴다", () => {
    expect(requestUsesEdgeCache(page({}, { method: "POST", body: "{}" }))).toBe(false);
    expect(requestUsesEdgeCache(page({}, { method: "HEAD" }))).toBe(false);
  });
  it("/api/·/_next/·/auth/ 는 안 쓴다", () => {
    for (const path of ["/api/me", "/api/daily/app", "/_next/image?url=x", "/auth/callback?code=1"]) {
      expect(requestUsesEdgeCache(new Request(`https://www.bomgichul.com${path}`))).toBe(false);
    }
  });
});

describe("응답: 공유 캐시를 허락한 것만 담는다", () => {
  it("s-maxage 가 있는 200 은 담는다", () => {
    expect(sharedCacheSeconds(shared())).toBe(31536000);
    expect(sharedCacheSeconds(shared({ "cache-control": "s-maxage=86400, stale-while-revalidate" }))).toBe(86400);
  });
  it("사용자별·동적 응답은 담지 않는다", () => {
    expect(sharedCacheSeconds(shared({ "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" }))).toBe(0);
    expect(sharedCacheSeconds(shared({ "cache-control": "private, s-maxage=60" }))).toBe(0);
    expect(sharedCacheSeconds(shared({ "cache-control": "public, max-age=0, must-revalidate" }))).toBe(0);
    expect(sharedCacheSeconds(shared({ "set-cookie": "sb-x-auth-token=1; Path=/" }))).toBe(0);
    expect(sharedCacheSeconds(shared({}, 404))).toBe(0);
    expect(sharedCacheSeconds(shared({}, 307))).toBe(0);
    expect(sharedCacheSeconds(new Response("x"))).toBe(0);
  });
  it("storeIfShared 는 허락 안 된 응답을 넣지 않는다", async () => {
    const puts: Request[] = [];
    const cache = { match: async () => undefined, put: async (key: Request) => { puts.push(key); } };
    const key = new Request("https://www.bomgichul.com/x");
    expect(await storeIfShared(cache, key, shared({ "set-cookie": "a=1" }))).toBe(false);
    expect(await storeIfShared(cache, key, shared({ "cache-control": "private, no-store" }))).toBe(false);
    expect(puts.length).toBe(0);
    expect(await storeIfShared(cache, key, shared())).toBe(true);
    expect(puts.length).toBe(1);
  });
});

describe("열쇠와 보관 꼴", () => {
  it("RSC 머리와 배포 버전마다 열쇠가 다르다", async () => {
    const plain = await edgeCacheKey(page(), "v1");
    const rsc = await edgeCacheKey(page({ rsc: "1" }), "v1");
    const prefetch = await edgeCacheKey(page({ rsc: "1", "next-router-prefetch": "1" }), "v1");
    const nextVersion = await edgeCacheKey(page(), "v2");
    expect(new Set([plain.url, rsc.url, prefetch.url, nextVersion.url]).size).toBe(4);
    expect(plain.url).toBe((await edgeCacheKey(page({ cookie: "theme=dark" }), "v1")).url);
  });
  it("보관했다 꺼내면 원래 머리·본문이 돌아온다", async () => {
    const original = shared({ vary: "rsc, next-router-state-tree", "content-type": "text/html; charset=utf-8" });
    const stored = toStored(original.clone(), 31536000, Date.now() - 5000);
    expect(stored.headers.get("cache-control")).toBe("public, max-age=31536000");
    expect(stored.headers.has("vary")).toBe(false);
    const { response, ageSeconds } = fromStored(stored);
    expect(response.headers.get("cache-control")).toBe(original.headers.get("cache-control"));
    expect(response.headers.get("vary")).toBe("rsc, next-router-state-tree");
    expect(response.headers.has("x-edge-stored-at")).toBe(false);
    expect(await response.text()).toBe("<html>ok</html>");
    expect(ageSeconds).toBeGreaterThan(4);
  });
});
