import { NextRequest, NextResponse } from "next/server";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";
import type { ExamTrackExam } from "@/lib/exam-track/types";

export const runtime = "nodejs";

const PUBLIC_HEADERS = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

async function loadTrackSubjectExams(
  scope: string,
  subjectId: string,
): Promise<ExamTrackExam[] | null> {
  switch (scope) {
    case "public_service":
      return (await import("@/lib/public-service-content")).getPublicServiceSubject(subjectId)?.exams ?? null;
    case "police":
      return (await import("@/lib/police-content")).getPoliceSubject(subjectId)?.exams ?? null;
    case "firefighter":
      return (await import("@/lib/firefighter-content")).getFirefighterSubject(subjectId)?.exams ?? null;
    case "housing":
      return (await import("@/lib/housing-content")).getHousingSubject(subjectId)?.exams ?? null;
    case "social_worker":
      return (await import("@/lib/social-worker-content")).getSocialWorkerSubject(subjectId)?.exams ?? null;
    case "history":
      return (await import("@/lib/history-content")).getHistorySubject(subjectId)?.exams ?? null;
    case "english":
      return (await import("@/lib/english-content")).getEnglishSubject(subjectId)?.exams ?? null;
    case "gugeo":
      return (await import("@/lib/gugeo-content")).getGugeoSubject(subjectId)?.exams ?? null;
    case "haengjeongsa":
      return (await import("@/lib/haengjeongsa-content")).getHaengjeongsaSubject(subjectId)?.exams ?? null;
    case "semusa":
      return (await import("@/lib/semusa-content")).getSemusaSubject(subjectId)?.exams ?? null;
    case "sanan":
      return (await import("@/lib/sanan-content")).getSananSubject(subjectId)?.exams ?? null;
    case "sonhae":
      return (await import("@/lib/sonhae-content")).getSonhaeSubject(subjectId)?.exams ?? null;
    case "nomusa":
      return (await import("@/lib/nomusa-content")).getNomusaSubject(subjectId)?.exams ?? null;
    case "gyeongbi":
      return (await import("@/lib/gyeongbi-content")).getGyeongbiSubject(subjectId)?.exams ?? null;
    case "gamjeong":
      return (await import("@/lib/gamjeong-content")).getGamjeongSubject(subjectId)?.exams ?? null;
    case "mullyu":
      return (await import("@/lib/mullyu-content")).getMullyuSubject(subjectId)?.exams ?? null;
    case "youth":
      return (await import("@/lib/youth-content")).getYouthSubject(subjectId)?.exams ?? null;
    default:
      return null;
  }
}

/**
 * 과목별 전체 기출 문항 JSON 지연 로드 API.
 * URL 세 번째 마디에 `{scope}--{subject}` 를 두어 Cloudflare Worker(worker.ts)의
 * routePrefix(앞 3마디)가 과목별로 완전히 분리되도록 설계했다(128MB 메모리 한도 보호).
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const sep = slug.indexOf("--");
  if (sep <= 0) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const scope = slug.slice(0, sep).trim();
  const subject = slug.slice(sep + 2).trim();
  if (
    !/^[a-z_]{1,32}$/.test(scope) ||
    !/^[a-z0-9_-]{1,64}$/i.test(subject)
  ) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  if (!isPublicCommunityScopeVisible(scope)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const exams = await loadTrackSubjectExams(scope, subject);
  if (!exams) {
    return NextResponse.json({ error: "과목을 찾을 수 없습니다." }, { status: 404 });
  }
  return NextResponse.json({ exams }, { headers: PUBLIC_HEADERS });
}
