"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { PcQuestionPractice, PcQuestionStudyProvider } from "@/components/pc-pro/PcStudyAction";
import type { PcQuestionFeature } from "@/lib/pc-access/study-features";
import { useStudyMode } from "./StudyMode";
import { DailyChoiceBadge } from "@/components/daily/DailyChoiceBadge";
import type { ExplanationOverview } from "@/components/exam/ExamQuestionSeoExplanations";

const EVENT_NAME = "exam:answer_revealed";
type ChoiceSelection = { number: number; incorrect: boolean } | null;
const RevealedChoice = createContext<ChoiceSelection>(null);

export function ExplanationChoiceSelection({ choice, children }: { choice: ChoiceSelection; children: React.ReactNode }) {
  return <RevealedChoice.Provider value={choice}>{children}</RevealedChoice.Provider>;
}

export function ExplanationChoiceBadge({ label, choiceNumber }: { label: string; choiceNumber?: number }) {
  const choice = useContext(RevealedChoice);
  if (!/^\d+$/.test(label.normalize("NFKC"))) {
    return <span className="shrink-0 font-display text-body-sm font-semibold text-ink">{label}</span>;
  }
  const tone = !choice || choice.number !== choiceNumber ? "default" : choice.incorrect ? "incorrect" : "selected";
  return <DailyChoiceBadge label={label} tone={tone} />;
}

/**
 * 해설을 항상 HTML에 두고(details), 정답 확인 시 자동으로 연다.
 * max-height:0 숨김 대신 네이티브 details라 크롤러가 본문을 안정적으로 읽는다.
 *
 * `externallyToggled` 의 경우에도 처음부터 summary 를 숨기지 않고, 사용자가
 * 문항을 풀지 않고 바로 해설을 확인하고 싶을 때 한 번 눌러 열 수 있게 둔다.
 * 일단 해설이 열린 뒤에만 중복 토글을 숨긴다.
 */
export function ExamSeoExplanationDetails({
  subject,
  year,
  questionNo,
  externallyToggled = false,
  practice,
  overview,
  children,
}: {
  subject: string;
  year: number;
  questionNo: number;
  externallyToggled?: boolean;
  practice?: { question: string; features: PcQuestionFeature[] };
  overview?: ExplanationOverview;
  children?: React.ReactNode;
}) {
  const [choice, setChoice] = useState<{ number: number; incorrect: boolean } | null>(null);
  const [opened, setOpened] = useState(false);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{
        subject: string;
        year: number;
        questionNo: number;
        open?: boolean;
        selectedChoice?: number | null;
        incorrect?: boolean;
      }>;
      const detail = ce.detail;
      if (!detail) return;
      if (detail.subject !== subject) return;
      if (detail.year !== year) return;
      if (detail.questionNo !== questionNo) return;
      const nextOpen = detail.open ?? true;
      const el = detailsRef.current;
      if (el) el.open = nextOpen;
      setOpened(nextOpen);
      if (detail.selectedChoice != null) setChoice({ number: detail.selectedChoice, incorrect: Boolean(detail.incorrect) });
    };

    window.addEventListener(EVENT_NAME, handler as EventListener);
    return () => window.removeEventListener(EVENT_NAME, handler as EventListener);
  }, [questionNo, subject, year]);

  const reading = useStudyMode(externallyToggled) === "read";
  const hideSummary = externallyToggled && (opened || reading);
  const sessionPrefix = overview?.sourceLabel ? ` ${overview.sourceLabel}` : "";
  const topicLabel = [overview?.category, overview?.subcategory && overview.subcategory !== overview.category ? overview.subcategory : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="exam-seo-explanations-wrap mt-10 border-t border-mist/60 pt-6">
      {overview ? (
        <section
          aria-label="문항 해설 구성 안내"
          className="mb-4 rounded-2xl border border-mist bg-snow/70 px-4 py-3.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-[12px] font-semibold text-electric-blue">
              봄기출 자체 해설 구성
            </span>
            {overview.choiceExplanationCount > 0 ? (
              <span className="rounded-full border border-mist bg-paper px-2.5 py-0.5 font-display text-[12px] text-ink">
                선지 {overview.choiceExplanationCount}개 해설
              </span>
            ) : null}
            {overview.sourceCount > 0 ? (
              <span className="rounded-full border border-mist bg-paper px-2.5 py-0.5 font-display text-[12px] text-ink">
                관련 근거 {overview.sourceCount}건
              </span>
            ) : null}
            {overview.hasRevision ? (
              <span className="rounded-full border border-[#007AFF]/40 bg-[#007AFF]/10 px-2.5 py-0.5 font-display text-[12px] font-semibold text-[color:light-dark(#0066D6,var(--color-carbon))]">
                개정반영
              </span>
            ) : null}
          </div>
          <p className="mt-2 font-display text-[13px] leading-relaxed text-smoke">
            {overview.year}년{sessionPrefix} {overview.subjectLabel} {overview.questionNo}번
            {topicLabel ? `(${topicLabel})` : ""} 문항의 정답과
            {overview.choiceExplanationCount > 0 ? ` 선지 ${overview.choiceExplanationCount}개별 자체 해설` : " 자체 해설"}이
            수록되어 있습니다. 위에서 번호를 골라 채점하거나 아래 버튼으로 바로 해설을
            열어 확인할 수 있습니다. 기출 지문은 시행기관 공개 자료이며, 해설과 근거 정리는
            봄기출이 직접 작성·편집했습니다.
          </p>
        </section>
      ) : null}
      <details
        ref={detailsRef}
        open={reading || opened}
        onToggle={(e) => { if (!reading) setOpened(e.currentTarget.open); }}
        className="exam-seo-explanations open:pb-2"
      >
        <summary
          className={`${hideSummary ? "hidden " : ""}cursor-pointer list-none font-display text-body-sm font-semibold text-ink marker:content-none [&::-webkit-details-marker]:hidden`}
        >
          <span className="inline-flex items-center gap-2 rounded-[var(--radius-buttons)] border border-carbon bg-paper px-4 py-2.5 shadow-[var(--shadow-button)] transition-colors hover:bg-snow">
            정답·선지별 해설 바로 보기
            <span aria-hidden className="text-fog">
              ▾
            </span>
          </span>
        </summary>
        <div className="pt-2"><ExplanationChoiceSelection choice={reading ? null : choice}>
          <PcQuestionStudyProvider question={opened || reading ? practice?.question : undefined}>
            {practice?.features.length ? <PcQuestionPractice features={practice.features}>{children}</PcQuestionPractice> : children}
          </PcQuestionStudyProvider>
        </ExplanationChoiceSelection></div>
      </details>
    </div>
  );
}
