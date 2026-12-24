"use client";

import { ChristmasCharm } from "@/components/holiday/Christmas";
import { englishStudyLinks } from "@/components/english/EnglishStudyLinks";
import { historyLibraryLinks } from "@/components/history/library/HistoryLibraryLinks";
import { HubFavoriteToggle } from "@/components/study/HubFavoriteToggle";
import { HubFavoritesEmpty, HubViewTabs } from "@/components/study/HubViewTabs";
import { hasExamPrintEditions } from "@/lib/exam-print";
import { isHubExamId, type HubExamId } from "@/lib/hub-favorites";
import { patternBookCatalog, patternBookHref } from "@/lib/pattern-books/catalog";
import { useHomeExamFavorites } from "@/lib/use-home-exam-favorites";
import Link from "next/link";
import { useMemo, useState } from "react";

export type HomeExamCard = {
  href: string;
  learnHref: string;
  lectureHref?: string;
  eyebrow: string;
  title: string;
  accentFrom: string;
  accentTo: string;
  cta: string;
};

const examsWithPatternBooks = new Set(patternBookCatalog.map((book) => book.site));

function ExamCardAction({
  href,
  label,
  examTitle,
  primary = false,
  prefetch,
}: {
  href: string;
  label: string;
  examTitle: string;
  primary?: boolean;
  prefetch?: false;
}) {
  const tone = primary
    ? "border-[#0066d6]/35 bg-[#007aff] text-white dark:bg-carbon dark:hover:bg-[#1e469f] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_8px_rgba(0,102,214,0.18)] hover:bg-[#0066d6] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_5px_14px_rgba(0,102,214,0.22)]"
    : "border-[#007aff]/30 bg-white/80 text-[#0066d6] dark:border-mist dark:text-carbon dark:shadow-none shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,102,214,0.06)] hover:bg-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_5px_14px_rgba(0,102,214,0.12)]";

  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-label={`${examTitle} ${label}`}
      className={`relative inline-flex min-h-10 min-w-0 px-2 items-center justify-center rounded-[16px] border py-2 text-center font-display text-[13px] font-semibold tracking-tight transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 ${tone}`}
    >
      {label}
    </Link>
  );
}

type ViewMode = "all" | "mine";

export function HomeExamSelection({ exams }: { exams: readonly HomeExamCard[] }) {
  const fav = useHomeExamFavorites();
  const [mode, setMode] = useState<ViewMode>("all");
  const loginHref = `/login?next=${encodeURIComponent("/#exam-selection")}`;

  const visible = useMemo(() => {
    if (mode !== "mine") return exams;
    return exams.filter((exam) => {
      const examId = exam.learnHref.slice(1);
      return fav.isFavorite(examId);
    });
  }, [exams, fav, mode]);

  return (
    <section id="exam-selection" className="mx-auto mb-10 max-w-5xl" aria-label="시험 선택">
      <div className="mb-5">
        <HubViewTabs
          ariaLabel="시험 보기 방식"
          value={mode}
          onChange={setMode}
          options={
            [
              { value: "all", label: "전체" },
              { value: "mine", label: "내 시험" },
            ] as const
          }
        />
      </div>

      {mode === "mine" && visible.length === 0 ? (
        <HubFavoritesEmpty hint="별을 눌러 자주 보는 시험을 모아 두세요. 공무원처럼 과목이 많은 시험은 학습홈에서 과목·직렬을 더 고를 수 있어요." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visible.map((exam, index) => {
            const lectureHref = exam.lectureHref;
            const examId = exam.learnHref.slice(1);
            const canPrint = hasExamPrintEditions(examId);
            const hubExamId: HubExamId | null = isHubExamId(examId) ? examId : null;

            return (
              <article
                key={exam.href}
                data-exam-card={examId}
                className="flex flex-col overflow-hidden rounded-[28px] border-[1.5px] border-carbon p-6 shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-1 md:p-7 dark:border-mist"
                style={{
                  backgroundImage: `linear-gradient(to bottom right,
                  light-dark(${exam.accentFrom}, color-mix(in srgb, var(--color-paper) 87%, ${exam.accentFrom})),
                  light-dark(${exam.accentTo}, var(--color-paper)))`,
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[13px] font-semibold tracking-[0.04em] text-fog">
                      <ChristmasCharm index={index} />{exam.eyebrow}
                    </p>
                    <h2 className="mt-2 font-display text-[34px] font-semibold tracking-tight text-ink md:text-[40px]">
                      {exam.title}
                    </h2>
                  </div>
                  {hubExamId ? (
                    <HubFavoriteToggle
                      scope="exam"
                      favorited={fav.isFavorite(hubExamId)}
                      pending={fav.auth === "pending" || !fav.loaded}
                      loginHref={fav.auth === "guest" ? loginHref : null}
                      label={exam.title}
                      onToggle={() => void fav.toggle(hubExamId)}
                    />
                  ) : null}
                </div>
                <div className="mt-6 grid grid-cols-3 gap-2 max-[359px]:grid-cols-2">
                  <ExamCardAction
                    href={exam.learnHref}
                    label={lectureHref ? "기출문제" : "학습 시작"}
                    examTitle={exam.title}
                    primary
                  />
                  {lectureHref ? (
                    <ExamCardAction
                      href={lectureHref}
                      label="강의 보기"
                      examTitle={exam.title}
                    />
                  ) : null}
                  <ExamCardAction
                    href={`${exam.learnHref}/daily`}
                    label="매일 10문제"
                    examTitle={exam.title}
                  />
                  {canPrint ? (
                    <ExamCardAction
                      href={`/print-exams?exam=${examId}`}
                      label="출력하기"
                      examTitle={exam.title}
                    />
                  ) : null}
                  {examId === "english"
                    ? englishStudyLinks.map(({ title, href }) => (
                        <ExamCardAction
                          key={href}
                          href={href}
                          label={title}
                          examTitle={exam.title}
                          prefetch={false}
                        />
                      ))
                    : null}
                  {examId === "history"
                    ? historyLibraryLinks.map(({ key, title, href }) => (
                        <ExamCardAction
                          key={key}
                          href={href}
                          label={title}
                          examTitle={exam.title}
                          prefetch={false}
                        />
                      ))
                    : null}
                  {examsWithPatternBooks.has(examId) ? (
                    <ExamCardAction
                      href={patternBookHref(examId)}
                      label="패턴 기본서"
                      examTitle={exam.title}
                      prefetch={false}
                    />
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
