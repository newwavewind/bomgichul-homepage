import { PcSubjectTools } from "@/components/pc-pro/PcSubjectTools";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SectionHeading } from "@/components/ui/Typography";
import { BackLink } from "@/components/ui/BackLink";
import {
  EXAM_SUBJECTS,
  ARCHIVE_SUBJECT_MAP,
  SUBJECT_LANDING_INFO,
  SITE_NAME,
} from "@/lib/constants";
import {
  getExamYears,
  getExamQuestionsForYear,
  type ExamSubject,
} from "@/lib/exam-questions";
import { ReviewPdfButton } from "@/components/exam/ReviewPdfButton";
import { SubjectBookmarkCount } from "@/components/exam/SubjectExtras";
import { ExamSessionCard } from "@/components/exam/ExamSessionCard";
import { ExamSessionGroup } from "@/components/exam/ExamSessionGroup";
import { SubjectUnitShare } from "@/components/exam-track/SubjectUnitShare";
import { SimpleAppInstallStrip } from "@/components/ui/SimpleAppInstallStrip";
import { absoluteUrl } from "@/lib/seo";

const VALID_SUBJECTS = EXAM_SUBJECTS.map((s) => s.value);

function isValidSubject(value: string): value is ExamSubject {
  return (VALID_SUBJECTS as string[]).includes(value);
}

interface ExamSubjectPageProps {
  params: Promise<{ subject: string }>;
}

export function generateStaticParams() {
  return VALID_SUBJECTS.map((subject) => ({ subject }));
}

export async function generateMetadata({
  params,
}: ExamSubjectPageProps): Promise<Metadata> {
  const { subject } = await params;
  if (!isValidSubject(subject)) return {};

  const label = ARCHIVE_SUBJECT_MAP[subject];
  const title = `공인중개사 ${label} 기출문제`;
  // 연도 범위를 글에 박지 않고 그 과목 기출에서 센다(「2016~2025년」인데 2026년이 이미 실려 있었다).
  const years = getExamYears(subject);
  const range = years.length ? `${Math.min(...years)}~${Math.max(...years)}년 ` : "";
  const description = `공인중개사 ${label} ${range}기출문제를 연도별로 제공합니다. 문항을 선택해 정답과 선지별 해설을 확인하세요.`;

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(`/exam/${subject}`) },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: absoluteUrl(`/exam/${subject}`),
      // 레이아웃의 og 이미지는 세그먼트 openGraph 정의에 통째로 덮인다 — 다시 넣는다.
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
  };
}

export default async function ExamSubjectPage({ params }: ExamSubjectPageProps) {
  const { subject } = await params;
  if (!isValidSubject(subject)) notFound();

  const label = ARCHIVE_SUBJECT_MAP[subject];
  const subjectInfo = SUBJECT_LANDING_INFO[subject];
  const subjectRound = subjectInfo.round;
  const years = getExamYears(subject);
  const yearQuestions = years.map((year) => ({
    year,
    questions: getExamQuestionsForYear(subject, year),
  }));
  const allQuestions = yearQuestions.flatMap((entry) => entry.questions);
  const yearRange = years.length
    ? years.length === 1
      ? `${years[0]}년`
      : `${Math.min(...years)}~${Math.max(...years)}년`
    : "";

  return (
    <div className="px-4 py-8 md:py-12">
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <BackLink href="/real-estate#exam">과목 목록으로</BackLink>

        <header className="mt-4 border-b border-mist pb-8">
          <SectionHeading as="h1">공인중개사 {label} 기출문제</SectionHeading>
          <p className="mt-3 max-w-3xl font-display text-body-sm leading-relaxed text-smoke">
            {subjectInfo.description}
            {yearRange ? ` ${yearRange} ${years.length}개년 총 ${allQuestions.length.toLocaleString("ko-KR")}문항의 정답과 선지별 해설을 로그인 없이 열람할 수 있습니다.` : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-4 font-display text-body-sm font-semibold">
            <Link href={`/concepts/${subject}`} className="text-electric-blue hover:underline">
              {label} 기출 올인원 개념 정리 →
            </Link>
            <Link href={`/pattern-books/real-estate/${subject}`} className="text-carbon hover:underline">
              {label} 패턴 기본서 무료 1권 →
            </Link>
          </div>
        </header>

        <section className="mb-10 mt-10 pt-4">
          <div className="flex justify-end">
            <ReviewPdfButton subject={subject} subjectLabel={label} toolbar />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <Link
              href={`/exam/${subject}/random`}
              className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
            >
              🎲 랜덤 문제
            </Link>
            <Link
              href={`/exam/${subject}/wrong`}
              className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
            >
              📕 오답노트 연습
            </Link>
            <Link
              href={`/exam/${subject}/review`}
              className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
            >
              📅 오늘의 복습
            </Link>
            <Link
              href={`/exam/${subject}/bookmarks`}
              className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
            >
              ★ 북마크<SubjectBookmarkCount subject={subject} />
            </Link>
            {years[0] ? (
              <Link
                href={`/exam/${subject}/${years[0]}/mock`}
                className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
              >
                ⏱ 모의고사
              </Link>
            ) : null}
            <Link
              href={`/exam/${subject}/review#study-stats`}
              className="rounded-2xl border border-mist bg-paper px-3 py-3 text-center font-display text-body-sm font-semibold text-ink hover:border-carbon"
            >
              📊 학습 통계
            </Link>
            <PcSubjectTools site={"real-estate"} subject={subject} features={["ox", "audio"]} />
          </div>
        </section>

        <div className="max-w-2xl">
          <ExamSessionGroup title={subjectRound}>
            {yearQuestions.map(({ year, questions }) => (
              <ExamSessionCard
                key={year}
                href={`/exam/${subject}/${year}/${questions[0].questionNo}`}
                year={year}
                questionCount={questions.length}
              />
            ))}
          </ExamSessionGroup>
        </div>

        <SubjectUnitShare exams={allQuestions} subjectLabel={label} />
        <SimpleAppInstallStrip scope="real_estate" />
      </div>
    </div>
  );
}
