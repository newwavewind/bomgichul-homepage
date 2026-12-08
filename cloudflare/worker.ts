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
type Env = {
  ASSETS: { fetch(input: Request | URL | string, init?: RequestInit): Promise<Response> };
  STATIC_BUCKET?: R2Bucket;
  CRON_SECRET?: string;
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
  // public/ 파일과 같은 정책: 하루 캐시, 주소가 바뀌지 않는 파일이라 CDN 은 길게.
  headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
  headers.set("X-Content-Type-Options", "nosniff");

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

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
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
    return openNext.fetch(request, withStaticAssets(env), ctx);
  },

  async scheduled(controller: { cron: string; scheduledTime: number }, env: Env, ctx: Ctx) {
    const secret = typeof env.CRON_SECRET === "string" ? env.CRON_SECRET : "";
    if (!secret) {
      console.warn("CRON_SECRET 이 없어 /api/cron/chat 을 건너뜀");
      return;
    }
    const request = new Request("https://www.bomgichul.com/api/cron/chat", {
      headers: { Authorization: `Bearer ${secret}`, "User-Agent": "cloudflare-cron" },
    });
    const response = await openNext.fetch(request, withStaticAssets(env), ctx);
    console.log(`cron ${controller.cron} /api/cron/chat → ${response.status}`);
  },
};
