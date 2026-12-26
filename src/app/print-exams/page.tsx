import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/ui/BackLink";
import { buildPageMetadata } from "@/lib/seo";
import { hasExamPrintEditions } from "@/lib/exam-print";
import { PrintExamsClient } from "./PrintExamsClient";

export const revalidate = 86400;

const tracks = [
  ["public-service", "공무원"],
  ["real-estate", "공인중개사"],
  ["police", "경찰공무원"],
  ["firefighter", "소방공무원"],
  ["housing", "주택관리사"],
  ["social-worker", "사회복지사 1급"],
  ["history", "한국사능력검정"],
  ["english", "공무원 영어"],
  ["gugeo", "공무원 국어"],
  ["haengjeongsa", "행정사"],
  ["semusa", "세무사"],
  ["sanan", "산업안전지도사"],
  ["sonhae", "손해평가사"],
  ["nomusa", "공인노무사"],
  ["gyeongbi", "경비지도사"],
  ["gamjeong", "감정평가사"],
  ["mullyu", "물류관리사"],
  ["youth", "청소년상담사"],
] as const;

const available = tracks
  .filter(([id]) => hasExamPrintEditions(id))
  .map(([id, title]) => ({ id, title }));
const description = "공식 시험지, 정답표, 번호별 해설을 한 PDF로 출력할 수 있어요.";

export const metadata: Metadata = buildPageMetadata({
  title: "기출문제·해설 출력",
  description,
  path: "/print-exams",
  noIndex: true,
});

function PrintExamsFallback() {
  return (
    <>
      <h1 className="mt-6 font-display text-heading font-bold text-ink">
        기출문제·해설 출력
      </h1>
      <p className="mb-6 mt-2 text-sm text-fog">{description}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {available.map(({ id, title }) => (
          <Link
            key={id}
            href={`/print-exams?exam=${id}`}
            className="rounded-xl border border-mist bg-paper px-4 py-3 font-display font-semibold text-ink hover:border-ios-blue"
          >
            {title}
          </Link>
        ))}
      </div>
    </>
  );
}

export default function PrintExamsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <BackLink href="/#exam-selection">시험 목록</BackLink>
      <Suspense fallback={<PrintExamsFallback />}>
        <PrintExamsClient available={available} description={description} />
      </Suspense>
    </div>
  );
}
