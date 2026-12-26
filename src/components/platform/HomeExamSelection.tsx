"use client";

import { ChristmasCharm } from "@/components/holiday/Christmas";
import { NewYearCharm } from "@/components/holiday/NewYear";
import { englishStudyLinks } from "@/components/english/EnglishStudyLinks";
import { historyLibraryLinks } from "@/components/history/library/HistoryLibraryLinks";
import { HubFavoriteToggle } from "@/components/study/HubFavoriteToggle";
import { HubFavoritesEmpty, HubViewTabs } from "@/components/study/HubViewTabs";
import { isHubExamId, type HubExamId } from "@/lib/hub-favorites";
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
  canPrint?: boolean;
  patternBookHref?: string;
};

function ExamCardAction({
  href,
  label,
  examTitle,
  primary = false,
  prefetch,
  hardLink = false,
}: {
  href: string;
  label: string;
  examTitle: string;
  primary?: boolean;
  prefetch?: false;
  hardLink?: boolean;
}) {
  const tone = primary
    ? "border-[#0066d6]/35 bg-[#007aff] text-white dark:bg-carbon dark:hover:bg-[#1e469f] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_8px_rgba(0,102,214,0.18)] hover:bg-[#0066d6] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_5px_14px_rgba(0,102,214,0.22)]"
    : "border-[#007aff]/30 bg-white/80 text-[#0066d6] dark:border-mist dark:text-carbon dark:shadow-none shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,102,214,0.06)] hover:bg-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_5px_14px_rgba(0,102,214,0.12)]";

  const className = `relative inline-flex min-h-10 min-w-0 px-2 items-center justify-center rounded-[16px] border py-2 text-center font-display text-[13px] font-semibold tracking-tight transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 ${tone}`;

  if (hardLink) {
    return (
      <a href={href} aria-label={`${examTitle} ${label}`} className={className}>
        {label}
      </a>
    );
  }

  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-label={`${examTitle} ${label}`}
      className={className}
    >
      {label}
    </Link>
  );
}

const JAPANESE_APP_ACTIONS = [
  { href: "/japanese#learn", label: "정규 레슨" },
  { href: "/japanese#dictionary", label: "사전" },
  { href: "/japanese#travel", label: "여행 회화" },
  { href: "/japanese#kana", label: "문자·발음" },
  { href: "/japanese#lens", label: "사진·통역" },
] as const;

const BIBLE_ENGLISH_APP_ACTIONS = [
  { href: "/bible-english#bible", label: "성경 읽기" },
  { href: "/bible-english#daily10", label: "매일 10구절" },
  { href: "/bible-english#allu", label: "성경 영어" },
  { href: "/bible-english#words", label: "단어장" },
  { href: "/bible-english#search", label: "성경 검색" },
] as const;

type ViewMode = "all" | "mine" | "공무원" | "전문자격" | "어학·한국사";

const EXAM_GROUP_BY_ID: Record<string, Exclude<ViewMode, "all" | "mine">> = {
  "public-service": "공무원",
  police: "공무원",
  firefighter: "공무원",
  english: "공무원",
  gugeo: "공무원",
  japanese: "어학·한국사",
  "bible-english": "어학·한국사",
  history: "어학·한국사",
  "real-estate": "전문자격",
  housing: "전문자격",
  "social-worker": "전문자격",
  haengjeongsa: "전문자격",
  semusa: "전문자격",
  sanan: "전문자격",
  sonhae: "전문자격",
  nomusa: "전문자격",
  gyeongbi: "전문자격",
  gamjeong: "전문자격",
  mullyu: "전문자격",
  youth: "전문자격",
};

export function HomeExamSelection({ exams }: { exams: readonly HomeExamCard[] }) {
  const fav = useHomeExamFavorites();
  const [mode, setMode] = useState<ViewMode>("all");
  const [filterQuery, setFilterQuery] = useState("");
  const loginHref = `/login?next=${encodeURIComponent("/#exam-selection")}`;

  const visible = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return exams.filter((exam) => {
      const examId = exam.learnHref.slice(1);
      if (mode === "mine" && !fav.isFavorite(examId)) return false;
      if (mode !== "all" && mode !== "mine" && EXAM_GROUP_BY_ID[examId] !== mode) return false;
      if (q) {
        const hay = `${exam.title} ${exam.eyebrow}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exams, fav, filterQuery, mode]);

  return (
    <section id="exam-selection" className="mx-auto mb-10 max-w-5xl" aria-label="시험 선택">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <HubViewTabs
          ariaLabel="시험 보기 방식"
          value={mode}
          onChange={setMode}
          options={
            [
              { value: "all", label: "전체" },
              { value: "mine", label: "내 시험" },
              { value: "공무원", label: "공무원" },
              { value: "전문자격", label: "전문자격" },
              { value: "어학·한국사", label: "어학·한국사" },
            ] as const
          }
        />
        <div className="relative w-full sm:w-56">
          <input
            type="search"
            value={filterQuery}
            onChange={(event) => setFilterQuery(event.target.value)}
            placeholder="시험 이름 빠르게 찾기"
            aria-label="시험 이름 빠르게 찾기"
            className="w-full rounded-xl border border-mist bg-paper px-3.5 py-2 font-display text-[13px] text-ink outline-none transition-colors placeholder:text-fog focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/15"
          />
        </div>
      </div>

      {mode === "mine" && visible.length === 0 && !filterQuery.trim() ? (
        <HubFavoritesEmpty hint="별을 눌러 자주 보는 시험을 모아 두세요. 공무원처럼 과목이 많은 시험은 학습홈에서 과목·직렬을 더 고를 수 있어요." />
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-mist bg-paper px-5 py-8 text-center">
          <p className="font-display text-body-sm text-smoke">
            「{filterQuery.trim()}」에 맞는 시험이 없어요.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterQuery("");
              setMode("all");
            }}
            className="mt-3 rounded-full border border-mist bg-white px-4 py-1.5 font-display text-[12px] font-semibold text-ink hover:border-carbon"
          >
            전체 시험 보기
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visible.map((exam, index) => {
            const lectureHref = exam.lectureHref;
            const examId = exam.learnHref.slice(1);
            const canPrint = Boolean(exam.canPrint);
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
                      <ChristmasCharm index={index} /><NewYearCharm index={index} />{exam.eyebrow}
                    </p>
                    <h2 className="mt-2 break-keep font-display text-[clamp(26px,7.2vw,34px)] font-semibold tracking-tight text-ink md:text-[40px]">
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
                  {examId === "japanese" ? (
                    <>
                      <ExamCardAction
                        href="/japanese"
                        label="학습 시작"
                        examTitle={exam.title}
                        primary
                        hardLink
                      />
                      {JAPANESE_APP_ACTIONS.map(({ href, label }) => (
                        <ExamCardAction
                          key={href}
                          href={href}
                          label={label}
                          examTitle={exam.title}
                          hardLink
                        />
                      ))}
                    </>
                  ) : examId === "bible-english" ? (
                    <>
                      <ExamCardAction
                        href="/bible-english"
                        label="학습 시작"
                        examTitle={exam.title}
                        primary
                        hardLink
                      />
                      {BIBLE_ENGLISH_APP_ACTIONS.map(({ href, label }) => (
                        <ExamCardAction
                          key={href}
                          href={href}
                          label={label}
                          examTitle={exam.title}
                          hardLink
                        />
                      ))}
                    </>
                  ) : (
                    <>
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
                          prefetch={false}
                        />
                      ) : null}
                      <ExamCardAction
                        href={`${exam.learnHref}/daily`}
                        label="매일 10문제"
                        examTitle={exam.title}
                        prefetch={false}
                      />
                      {canPrint ? (
                        <ExamCardAction
                          href={`/print-exams?exam=${examId}`}
                          label="출력하기"
                          examTitle={exam.title}
                          prefetch={false}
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
                      {exam.patternBookHref ? (
                        <ExamCardAction
                          href={exam.patternBookHref}
                          label="패턴 기본서"
                          examTitle={exam.title}
                          prefetch={false}
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
