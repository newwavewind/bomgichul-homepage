import { afterEach, describe, expect, it, vi } from "vitest";
import { toStored } from "./edge-cache";
import front from "./front";

const request = (headers?: HeadersInit) => new Request("https://www.bomgichul.com/history", { headers });
const publicPage = (text: string) => new Response(text, { headers: { "cache-control": "s-maxage=31536000" } });
type PageKv = NonNullable<Parameters<typeof front.fetch>[1]["PAGE_KV"]>;

function setup(stored?: Response) {
  const cache = {
    match: vi.fn(async () => stored),
    put: vi.fn(async (_key: Request, response: Response) => {
      stored = response;
    }),
    delete: vi.fn(),
  };
  vi.stubGlobal("caches", { default: cache });
  const env = {
    BACKEND: { fetch: vi.fn(async () => publicPage("origin")) },
    PAGE_KV: {
      getWithMetadata: vi.fn<PageKv["getWithMetadata"]>().mockResolvedValue({ value: null, metadata: null }),
      put: vi.fn<PageKv["put"]>().mockResolvedValue(undefined),
    },
  };
  const tasks: Promise<unknown>[] = [];
  const ctx = { waitUntil: (task: Promise<unknown>) => { tasks.push(task); } };
  return { cache, env, ctx, finish: () => Promise.all(tasks) };
}

afterEach(() => vi.unstubAllGlobals());

describe("앞단 지역 캐시와 전역 페이지 사본", () => {
  it("일반 페이지는 전역 사본을 쓰고, 연속 요청은 지역에서 반환한다", async () => {
    const { env, ctx, finish } = setup();
    expect(await (await front.fetch(request(), env, ctx)).text()).toBe("origin");
    await finish();
    expect((await front.fetch(request(), env, ctx)).headers.get("x-bomgichul-cache")).toBe("HIT");
    expect(env.BACKEND.fetch).toHaveBeenCalledTimes(1);
    expect(env.PAGE_KV.getWithMetadata).toHaveBeenCalledTimes(1);
    expect(env.PAGE_KV.put).toHaveBeenCalledTimes(1);
  });

  it("RSC 요청은 지역 캐시에 남기며 KV 호출 없이 다시 제공한다", async () => {
    const { env, ctx, finish } = setup();
    const rsc = request({ rsc: "1", "next-router-state-tree": "one-variant" });
    expect(await (await front.fetch(rsc, env, ctx)).text()).toBe("origin");
    await finish();
    expect((await front.fetch(rsc, env, ctx)).headers.get("x-bomgichul-cache")).toBe("HIT");
    expect(env.PAGE_KV.getWithMetadata).not.toHaveBeenCalled();
    expect(env.PAGE_KV.put).not.toHaveBeenCalled();
  });

  it("로그인 요청은 본체에 전달하고 공유 캐시를 사용하지 않는다", async () => {
    const { env, ctx, cache } = setup();
    const response = await front.fetch(request({ cookie: "sb-test-auth-token.0=session" }), env, ctx);
    expect(response.headers.get("x-bomgichul-cache")).toBe("BYPASS");
    expect(cache.match).not.toHaveBeenCalled();
    expect(env.PAGE_KV.put).not.toHaveBeenCalled();
  });

  it("다른 지역이 갱신한 사본으로 오래된 지역 캐시를 채울 수 있다", async () => {
    const { env, ctx, finish } = setup(toStored(publicPage("old"), 86400, Date.now() - 660_000));
    env.PAGE_KV.getWithMetadata.mockResolvedValueOnce({
      value: await new Response("global").arrayBuffer(),
      metadata: { t: Date.now(), h: [["cache-control", "s-maxage=31536000"]] },
    });
    expect(await (await front.fetch(request(), env, ctx)).text()).toBe("old");
    await finish();
    expect(await (await front.fetch(request(), env, ctx)).text()).toBe("global");
    expect(env.BACKEND.fetch).not.toHaveBeenCalled();
    expect(env.PAGE_KV.put).not.toHaveBeenCalled();
  });

  it("공유 HTML 응답에는 브라우저 재검증(max-age=0, must-revalidate)을 붙여 옛 HTML 고착을 막는다", async () => {
    const { env, ctx, finish } = setup();
    env.BACKEND.fetch.mockResolvedValueOnce(
      new Response("<html>ok</html>", {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000",
        },
      }),
    );
    const first = await front.fetch(request(), env, ctx);
    expect(first.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate, s-maxage=31536000, stale-while-revalidate=2592000",
    );
    await finish();
    const cached = await front.fetch(request(), env, ctx);
    expect(cached.headers.get("x-bomgichul-cache")).toBe("HIT");
    expect(cached.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate, s-maxage=31536000, stale-while-revalidate=2592000",
    );
  });
});

describe("지난 배포의 정적 파일", () => {
  const asset = (path: string) => new Request(`https://www.bomgichul.com${path}`);
  const bucket = (files: Record<string, string>) => ({
    get: vi.fn(async (key: string) => key in files ? {
      body: new Response(files[key]).body!, size: files[key].length, httpEtag: '"e"', uploaded: new Date(),
      writeHttpMetadata: (headers: Headers) => headers.set("content-type", "text/css"),
    } : null),
  });

  it("지금 배포에 없는 옛 CSS 를 R2 에서 찾아 오래 보관하게 내준다", async () => {
    const { env, ctx } = setup();
    const response = await front.fetch(asset("/_next/static/css/old.css?dpl=bom-1"), { ...env, STATIC_BUCKET: bucket({ "_next/static/css/old.css": "body{}" }) }, ctx);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("body{}");
    expect(response.headers.get("content-type")).toBe("text/css");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(env.BACKEND.fetch).not.toHaveBeenCalled();
  });

  it("주소에 부호화된 괄호가 있어도 같은 파일을 찾는다", async () => {
    const { env, ctx } = setup();
    const store = bucket({ "_next/static/chunks/app/[exam]/page-1.js": "1", "_next/static/chunks/app/[[___section]]/page-2.js": "2" });
    expect((await front.fetch(asset("/_next/static/chunks/app/%5Bexam%5D/page-1.js"), { ...env, STATIC_BUCKET: store }, ctx)).status).toBe(200);
    expect((await front.fetch(asset("/_next/static/chunks/app/%5B%5B...section%5D%5D/page-2.js"), { ...env, STATIC_BUCKET: store }, ctx)).status).toBe(200);
  });

  it("R2 에도 없으면 본체에 묻는다(배포가 퍼지는 동안의 새 파일)", async () => {
    const { env, ctx } = setup();
    await front.fetch(asset("/_next/static/css/new.css"), { ...env, STATIC_BUCKET: bucket({}) }, ctx);
    expect(env.BACKEND.fetch).toHaveBeenCalledTimes(1);
  });
});
