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
    const { env, ctx, finish } = setup(toStored(publicPage("old"), 86400, Date.now() - 90_000_000));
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

  it("비로그인 게스트의 /api/me·/api/personal-home 은 본체 Worker 없이 즉시 빈 JSON 을 반환한다", async () => {
    const { env, ctx } = setup();
    const meRes = await front.fetch(new Request("https://www.bomgichul.com/api/me"), env, ctx);
    expect(meRes.status).toBe(200);
    expect(await meRes.json()).toEqual({ user: null, conversations: [], unreadNotifications: 0 });
    const homeRes = await front.fetch(new Request("https://www.bomgichul.com/api/personal-home"), env, ctx);
    expect(await homeRes.json()).toEqual({ nickname: null, data: null });
    expect(env.BACKEND.fetch).not.toHaveBeenCalled();
  });

  it("공개 기출 PDF(/api/archive-file/*)는 앞단 엣지 캐시로 직접 스트리밍해 본체 Worker 와 Storage 재호출을 막는다", async () => {
    const { env, ctx, finish } = setup();
    const upstreamFetch = vi.fn(async () => new Response("%PDF-1.7", {
      status: 200,
      headers: { "content-type": "application/pdf", "content-length": "8" },
    }));
    vi.stubGlobal("fetch", upstreamFetch);
    const req = new Request("https://www.bomgichul.com/api/archive-file/2025/test.pdf");
    const first = await front.fetch(req, env, ctx);
    expect(first.status).toBe(200);
    expect(first.headers.get("x-bomgichul-cache")).toBe("MISS");
    expect(first.headers.get("cache-control")).toContain("s-maxage=604800");
    await finish();
    const second = await front.fetch(req, env, ctx);
    expect(second.headers.get("x-bomgichul-cache")).toBe("HIT");
    expect(upstreamFetch).toHaveBeenCalledTimes(1);
    expect(env.BACKEND.fetch).not.toHaveBeenCalled();
  });

  it("공개 기출 PDF 경로에 인코딩된 경로 탐색(%2e%2e·역슬래시·잘못된 인코딩)이 있으면 400 으로 차단한다", async () => {
    const { env, ctx } = setup();
    const upstreamFetch = vi.fn();
    vi.stubGlobal("fetch", upstreamFetch);
    for (const badPath of [
      "/api/archive-file/%2e%2e%2fsecret.pdf",
      "/api/archive-file/2025/%2e%2e%5csecret.pdf",
      "/api/archive-file/%252e%252e/secret.pdf",
      "/api/archive-file/%E0%A4%A",
    ]) {
      const res = await front.fetch(new Request(`https://www.bomgichul.com${badPath}`), env, ctx);
      expect(res.status).toBe(400);
    }
    expect(upstreamFetch).not.toHaveBeenCalled();
    expect(env.BACKEND.fetch).not.toHaveBeenCalled();
  });

  it("공유 HTML 응답은 엣지 캐시 후 브라우저에는 max-age=0, must-revalidate 만 내려 옛 HTML 고착을 막는다", async () => {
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
    expect(first.headers.get("cache-control")).toBe("public, no-cache, max-age=0, must-revalidate");
    await finish();
    const cached = await front.fetch(request(), env, ctx);
    expect(cached.headers.get("x-bomgichul-cache")).toBe("HIT");
    expect(cached.headers.get("cache-control")).toBe("public, no-cache, max-age=0, must-revalidate");
  });

  it("link 헤더가 1KB 를 넘어도 메타데이터 한도를 넘지 않고 PAGE_KV 에 정상 저장된다", async () => {
    const { env, ctx, finish } = setup();
    const hugeLink = Array.from({ length: 12 }, (_, i) => `</_next/static/css/chunk-${i}-abcdef0123456789.css>; rel=preload; as="style"`).join(", ");
    env.BACKEND.fetch.mockResolvedValueOnce(
      new Response("<html>ok</html>", {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000",
          link: hugeLink,
        },
      }),
    );
    await front.fetch(request(), env, ctx);
    await finish();
    expect(env.PAGE_KV.put).toHaveBeenCalledTimes(1);
    const putOpts = env.PAGE_KV.put.mock.calls[0]?.[2];
    expect(JSON.stringify(putOpts?.metadata).length).toBeLessThan(1000);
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

  it("지금 배포에 없는 옛 CSS 를 R2 에서 찾아 오래 보관하게 내준다(If-Modified-Since 에도 200 본문 반환)", async () => {
    const { env, ctx } = setup();
    const store = bucket({ "_next/static/css/old.css": "body{}" });
    const req = new Request("https://www.bomgichul.com/_next/static/css/old.css?dpl=bom-1", {
      headers: { "If-Modified-Since": "Sat, 26 Dec 2026 02:00:00 GMT" },
    });
    const response = await front.fetch(req, { ...env, STATIC_BUCKET: store }, ctx);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("body{}");
    expect(response.headers.get("content-type")).toBe("text/css");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(store.get).toHaveBeenCalledWith("_next/static/css/old.css", expect.objectContaining({ onlyIf: undefined }));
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

  it("일본어 마스터(/japanese·/japanese/·/japanese/assets/*·voice.idx)를 본체 없이 R2 에서 직접 제공한다", async () => {
    const store = {
      get: vi.fn(async (key: string) => {
        const files: Record<string, { body: string; type: string }> = {
          "japanese/index.html": { body: "<!doctype html><title>일본어 마스터</title>", type: "text/html; charset=utf-8" },
          "japanese/assets/app-123.js": { body: "console.log(1)", type: "text/javascript" },
          "japanese/voice.idx": { body: "idx", type: "application/octet-stream" },
        };
        const hit = files[key];
        if (!hit) return null;
        return {
          body: new Response(hit.body).body!,
          size: hit.body.length,
          httpEtag: '"j"',
          uploaded: new Date(),
          writeHttpMetadata: (headers: Headers) => headers.set("content-type", hit.type),
        };
      }),
    };
    const run = async (path: string) => {
      const { env, ctx } = setup();
      const res = await front.fetch(asset(path), { ...env, STATIC_BUCKET: store }, ctx);
      expect(env.BACKEND.fetch).not.toHaveBeenCalled();
      return res;
    };

    const rootRes = await run("/japanese");
    expect(rootRes.status).toBe(200);
    expect(rootRes.headers.get("cache-control")).toBe("public, no-cache, max-age=0, must-revalidate");
    expect(await rootRes.text()).toContain("일본어 마스터");

    const slashRes = await run("/japanese/");
    expect(slashRes.status).toBe(200);

    const jsRes = await run("/japanese/assets/app-123.js");
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get("cache-control")).toContain("immutable");

    const idxRes = await run("/japanese/voice.idx");
    expect(idxRes.status).toBe(200);
    expect(idxRes.headers.get("cache-control")).toContain("s-maxage=86400");
  });

  it("바이블 잉글리시(/bible-english·/bible-english/·assets·cardbg)를 본체 없이 R2 에서 직접 제공한다", async () => {
    const store = {
      get: vi.fn(async (key: string) => {
        const files: Record<string, { body: string; type: string }> = {
          "bible-english/index.html": { body: "<!doctype html><title>바이블 잉글리시</title>", type: "text/html; charset=utf-8" },
          "bible-english/assets/index-abc.js": { body: "console.log(1)", type: "text/javascript" },
          "bible-english/cardbg/thumb/sample.webp": { body: "webp", type: "image/webp" },
        };
        const hit = files[key];
        if (!hit) return null;
        return {
          body: new Response(hit.body).body!,
          size: hit.body.length,
          httpEtag: '"b"',
          uploaded: new Date(),
          writeHttpMetadata: (headers: Headers) => headers.set("content-type", hit.type),
        };
      }),
    };
    const run = async (path: string) => {
      const { env, ctx } = setup();
      const res = await front.fetch(asset(path), { ...env, STATIC_BUCKET: store }, ctx);
      expect(env.BACKEND.fetch).not.toHaveBeenCalled();
      return res;
    };

    const rootRes = await run("/bible-english");
    expect(rootRes.status).toBe(200);
    expect(rootRes.headers.get("cache-control")).toBe("public, no-cache, max-age=0, must-revalidate");
    expect(await rootRes.text()).toContain("바이블 잉글리시");

    const slashRes = await run("/bible-english/");
    expect(slashRes.status).toBe(200);

    const jsRes = await run("/bible-english/assets/index-abc.js");
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get("cache-control")).toContain("immutable");

    const thumbRes = await run("/bible-english/cardbg/thumb/sample.webp");
    expect(thumbRes.status).toBe(200);
    expect(thumbRes.headers.get("cache-control")).toContain("s-maxage=86400");
  });
});
