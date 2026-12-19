import { NextResponse } from "next/server";
import { detectReportDevice } from "@/lib/app-report-device";
import {
  createAdminClient,
  ensureAppReportAuthorId,
} from "@/lib/supabase/admin";

import { communityBaseHref, isValidCommunityScope } from "@/lib/exam-track/community";
import type { CommunityScope } from "@/types/database";

type ReportType = "error" | "feedback";

const TYPE_TO_CATEGORY: Record<ReportType, "bug" | "feedback"> = {
  error: "bug",
  feedback: "feedback",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const type = body?.type as ReportType;
    const title = String(body?.title ?? "").trim();
    const content = String(body?.content ?? "").trim();
    const requestedScope = body?.communityScope;

    if (type !== "error" && type !== "feedback") {
      return json({ error: "type은 error 또는 feedback 이어야 합니다." }, 400);
    }
    if (!title || title.length > 200) {
      return json({ error: "제목은 1~200자로 입력해주세요." }, 400);
    }
    if (!content || content.length > 8000) {
      return json({ error: "내용은 1~8000자로 입력해주세요." }, 400);
    }
    // 2026-08-09 이전에 배포된 공인중개사 앱은 communityScope를 보내지 않는다.
    // 서버에서 기존 형식을 계속 받아 주면 앱을 다시 배포하지 않아도 피드백이 복구된다.
    if (requestedScope != null && !isValidCommunityScope(requestedScope)) {
      return json({
        error: "communityScope는 real_estate | public_service | police | firefighter | housing | social_worker | history | english | gugeo | haengjeongsa | semusa | sanan | sonhae | nomusa | gyeongbi | gamjeong | mullyu | youth 중 하나여야 합니다.",
      }, 400);
    }
    const communityScope: CommunityScope = requestedScope ?? "real_estate";

    const authorId = await ensureAppReportAuthorId();
    const admin = createAdminClient();
    const category = TYPE_TO_CATEGORY[type];

    const { data, error } = await admin
      .from("posts")
      .insert({
        author_id: authorId,
        category,
        community_scope: communityScope,
        title,
        content,
      })
      .select("id")
      .single();

    if (error) {
      return json({ error: error.message }, 500);
    }

    // 글은 이미 등록됐다. 기기 저장 실패로 앱이 같은 글을 다시 보내지 않게 한다.
    const device = detectReportDevice(request.headers);
    if (device) {
      try {
        const { error: deviceError } = await admin
          .from("app_report_devices")
          .insert({ post_id: data.id, device });
        if (deviceError) console.warn("제보 기기 저장 실패", deviceError.code);
      } catch {
        console.warn("제보 기기 저장 실패");
      }
    }

    const communityPath = communityBaseHref(communityScope);

    return json({
      ok: true,
      id: data.id,
      url: `${communityPath}/${data.id}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "제보 저장에 실패했습니다.";
    return json({ error: message }, 500);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
