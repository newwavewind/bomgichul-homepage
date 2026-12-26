import { NextResponse } from "next/server";
import { ARCHIVE_SUBJECT_MAP, SUBJECT_LANDING_INFO } from "@/lib/constants";
import { examPrintOptions, hasExamPrintEditions } from "@/lib/exam-print";
import police from "@/data/police/manifest.json";
import publicService from "@/data/public-service/manifest.json";
import firefighter from "@/data/firefighter/manifest.json";
import housing from "@/data/housing/manifest.json";
import socialWorker from "@/data/social-worker/manifest.json";
import history from "@/data/history/manifest.json";
import english from "@/data/english/manifest.json";
import gugeo from "@/data/gugeo/manifest.json";
import haengjeongsa from "@/data/haengjeongsa/manifest.json";
import semusa from "@/data/semusa/manifest.json";
import sanan from "@/data/sanan/manifest.json";
import sonhae from "@/data/sonhae/manifest.json";
import nomusa from "@/data/nomusa/manifest.json";
import gyeongbi from "@/data/gyeongbi/manifest.json";
import gamjeong from "@/data/gamjeong/manifest.json";
import mullyu from "@/data/mullyu/manifest.json";
import youth from "@/data/youth/manifest.json";

type ManifestEntry = { id: string; label: string; track?: string };

const tracks: ReadonlyArray<readonly [string, string, readonly ManifestEntry[]]> = [
  ["public-service", "공무원", publicService],
  ["real-estate", "공인중개사", []],
  ["police", "경찰공무원", police],
  ["firefighter", "소방공무원", firefighter],
  ["housing", "주택관리사", housing],
  ["social-worker", "사회복지사 1급", socialWorker],
  ["history", "한국사능력검정", history],
  ["english", "공무원 영어", english],
  ["gugeo", "공무원 국어", gugeo],
  ["haengjeongsa", "행정사", haengjeongsa],
  ["semusa", "세무사", semusa],
  ["sanan", "산업안전지도사", sanan],
  ["sonhae", "손해평가사", sonhae],
  ["nomusa", "공인노무사", nomusa],
  ["gyeongbi", "경비지도사", gyeongbi],
  ["gamjeong", "감정평가사", gamjeong],
  ["mullyu", "물류관리사", mullyu],
  ["youth", "청소년상담사", youth],
];

const realEstateBookletLabels: Partial<Record<string, string>> = {
  "1": "1차 시험지",
  "2": "2차 통합 시험지",
  "2-1": "2차 1교시 시험지",
  "2-2": "2차 2교시 시험지",
};

const PUBLIC_CACHE = {
  "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const exam = searchParams.get("exam") ?? "";
  const selected = tracks.find(([id]) => id === exam && hasExamPrintEditions(id));
  if (!selected) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: { "cache-control": "public, max-age=60" } });
  }
  const editions = examPrintOptions(selected[0]).map((entry) => {
    const manifestSubject = selected[2].find(({ id }) => id === entry.subject);
    const label = manifestSubject?.label ?? ARCHIVE_SUBJECT_MAP[entry.subject] ?? entry.subject;
    const booklet = /^real-estate-\d{4}-(.+)\.pdf$/.exec(entry.file)?.[1];
    return {
      ...entry,
      subjectLabel:
        selected[0] === "youth" && manifestSubject?.track
          ? `${manifestSubject.track} · ${label}`
          : label,
      subjectGroup:
        selected[0] === "real-estate"
          ? SUBJECT_LANDING_INFO[entry.subject as keyof typeof SUBJECT_LANDING_INFO]?.round
          : undefined,
      bookletLabel: booklet ? realEstateBookletLabels[booklet] : undefined,
    };
  });
  return NextResponse.json(
    { examId: selected[0], examLabel: selected[1], editions },
    { headers: PUBLIC_CACHE },
  );
}
