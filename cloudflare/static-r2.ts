// public/ 의 무거운 묶음(exam-print 등)을 원래 주소 그대로 R2(STATIC_BUCKET)에서 내보낸다.
// 본체 Worker(worker.ts)와 앞단 Worker(front.ts)가 함께 쓴다.
import { nextStaticKey, STATIC_PREFIXES } from "../scripts/cloudflare/r2-layout.mjs";
import { isPublicExamVisible } from "../src/lib/public-exam-visibility";

type R2Range = { offset?: number; length?: number; suffix?: number };
type R2ObjectBody = {
  body: ReadableStream;
  size: number;
  httpEtag: string;
  uploaded: Date;
  range?: R2Range;
  writeHttpMetadata(headers: Headers): void;
};
export type R2Bucket = {
  get(key: string, options?: { range?: Headers; onlyIf?: Headers }): Promise<R2ObjectBody | { httpEtag: string } | null>;
};
const prefixes = new Set<string>(STATIC_PREFIXES);
// /exam/... 은 페이지 주소(app/exam)와 겹친다. 확장자가 있는 파일 주소만 R2 로 보낸다.
const fileLike = /\.[a-z0-9]{2,5}$/i;
/**
 * 지난 배포의 CSS·JS·글꼴. 지금 배포에 있는 파일은 Worker 보다 먼저 정적 자산으로 나가므로, 여기 오는 것은 옛 파일이다.
 * iPhone Safari 는 내려 둔 탭을 되살릴 때 저장해 둔 옛 HTML 을 쓰고 그때의 CSS 를 다시 찾는다. 없으면 글자만 나온다(12-24).
 * 배포할 때마다 sync-r2.mjs next-static 이 쌓아 둔다.
 */
const NEXT_STATIC = "_next/static/";
/** 이름에 내용 해시가 든 파일이라 바뀌지 않는다. prune-assets.mjs 의 _headers 와 같은 값. */
const IMMUTABLE = "public, max-age=31536000, immutable";

export function staticKey(pathname: string): string | null {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const key = decoded.replace(/^\/+/, "");
  if (key === "japanese" || key === "japanese/") {
    return "japanese/index.html";
  }
  if (key === "bible-english" || key === "bible-english/") {
    return "bible-english/index.html";
  }
  if (key.startsWith(NEXT_STATIC)) {
    const stored = nextStaticKey(key);
    return fileLike.test(stored) && !stored.includes("..") && !stored.includes("\\") ? stored : null;
  }
  const first = key.split("/", 1)[0];
  if (!prefixes.has(first) || key === first) return null;
  if (key.includes("..") || key.includes("\\")) return null;
  if (first === "exam" && !fileLike.test(key)) return null;
  return key;
}

function notFound() {
  return new Response("Not Found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
}

export async function serveStatic(request: Request, key: string, bucket: R2Bucket | undefined): Promise<Response | null> {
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
  if (!bucket) return null;

  // 내용 해시가 든 불변 파일(_next/static·japanese/assets·bible-english/assets)이 R2 까지 왔다면 브라우저가 실제 본문을 필요로 하는 상황이다.
  // If-Modified-Since 등으로 빈 304 를 돌려주면 iOS Safari 의 깨진 캐시가 복구되지 않으므로 항상 200 본문을 내준다.
  const isImmutable =
    key.startsWith(NEXT_STATIC) ||
    key.startsWith("japanese/assets/") ||
    key.startsWith("bible-english/assets/");
  const object = await bucket.get(key, {
    range: request.headers,
    onlyIf: isImmutable ? undefined : request.headers,
  });
  if (!object) return key.startsWith("exam/") || key.startsWith(NEXT_STATIC) ? null : notFound();

  const headers = new Headers();
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  // _next/static·정적 앱 assets 는 내용 해시가 있어 영구 캐시, HTML 엔트리는 브라우저 재검증, 그 외 미디어·PDF·데이터는 엣지 1일 캐시.
  const isSpaHtml = key === "japanese/index.html" || key === "bible-english/index.html";
  headers.set(
    "Cache-Control",
    isImmutable
      ? IMMUTABLE
      : isSpaHtml
        ? "public, max-age=0, s-maxage=86400, must-revalidate"
        : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  );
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
