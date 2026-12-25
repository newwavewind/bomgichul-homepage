import { NextRequest, NextResponse } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

/**
 * 공개 기출 원본 PDF(archive 버킷) 프록시/폴백.
 * 운영 Cloudflare에서는 앞단 Worker(cloudflare/front.ts)가 엣지 캐시(Cache API)로 직접 스트리밍해
 * 본체 Worker 호출·Supabase Storage 이그레스를 모두 줄이고, 로컬 개발 서버에서는 여기서 안전하게 연결한다.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "storage unavailable" }, { status: 503 });
  }
  const { path: segments } = await context.params;
  if (
    !segments?.length ||
    segments.some(
      (seg) =>
        !seg ||
        seg === "." ||
        seg === ".." ||
        seg.includes("..") ||
        seg.includes("\\") ||
        seg.includes("/") ||
        seg.includes("\0"),
    )
  ) {
    return NextResponse.json({ error: "invalid path" }, { status: 400 });
  }
  const encodedPath = segments.map((s) => encodeURIComponent(s)).join("/");
  const { url } = getSupabaseEnv();
  const target = `${url}/storage/v1/object/public/archive/${encodedPath}`;
  return NextResponse.redirect(target, {
    status: 302,
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
