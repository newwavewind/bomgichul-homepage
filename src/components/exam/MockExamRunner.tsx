"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { RealtorQuestionMaterials } from "@/components/exam/RealtorQuestionMaterials";
import { getRealestateOriginalMaterial, withOriginalChoiceImages } from "@/lib/realestate-original-exam-materials";
import { ExamReferenceList } from "@/components/exam/ExamReferenceList";
import { plainStudyText } from "@/lib/study-text";
import { ExamAnswerList } from "@/components/exam/ExamAnswerList";
import { ExamQuestionSeoExplanations } from "@/components/exam/ExamQuestionSeoExplanations";
import { TableComboChoiceRows } from "@/components/exam/TableComboChoiceRows";
import { PrimaryButton, OutlineButton } from "@/components/ui/Button";
import { isTableCompositeQuestion } from "@/lib/composite-exam";
import { enrichTableCompositeQuestion } from "@/lib/realestate-table-composites";
import { trackEvent } from "@/lib/analytics";
import { ARCHIVE_SUBJECT_MAP } from "@/lib/constants";
import type { ExamQuestion } from "@/lib/exam-questions";
import { answerKeyString, matchesCorrectChoice } from "@/lib/answer-key";
import { isStatementCompositeQuestion } from "@/lib/exam-questions";
import { writeChatShareDraft } from "@/components/chat/ShareToChatButton";

function formatElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

type PreparedQuestion = {
  q: ExamQuestion;
  enriched: ExamQuestion;
  isStatementComposite: boolean;
  isTableComposite: boolean;
};

const MockQuestionCard = memo(function MockQuestionCard({
  prepared,
  selected,
  submitted,
  userId,
  onSelect,
}: {
  prepared: PreparedQuestion;
  selected: string | undefined;
  submitted: boolean;
  userId: string | null;
  onSelect: (questionNo: number, value: string) => void;
}) {
  const { q, enriched, isStatementComposite, isTableComposite } = prepared;
  const originalMaterial = getRealestateOriginalMaterial(q);
  const answerKey = answerKeyString(q);
  const isCorrect = submitted && matchesCorrectChoice(answerKey, selected);
  const isWrong = submitted && Boolean(selected) && !matchesCorrectChoice(answerKey, selected);
  const selectedItem = isStatementComposite
    ? q.comboChoices.find((choice) => String(choice.no) === selected)
    : q.items.find((item) => item.key === selected);

  return (
    <div className="rounded-[var(--radius-cards)] border border-carbon bg-paper p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="font-display text-body font-bold text-ink">{q.questionNo}번</span>
        {submitted && (
          <span
            className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-bold ${
              isCorrect
                ? "bg-[#6366f1] text-paper"
                : isWrong
                  ? "bg-[#ef4444] text-paper"
                  : "bg-mist text-smoke"
            }`}
          >
            {isCorrect ? "정답" : isWrong ? "오답" : "미응답"}
          </span>
        )}
      </div>

      <RealtorQuestionMaterials question={q} original={originalMaterial} />

      {!submitted ? (
        isStatementComposite ? (
          <div className="space-y-4">
            {!originalMaterial?.includesItemLabels ? <div className="space-y-2">
              {q.items.map((item) => (
                <div
                  key={item.key}
                  className="rounded-[var(--radius-buttons)] border border-mist bg-surface px-4 py-2.5 font-display text-body-sm text-ink"
                >
                  <span className="font-semibold">{item.label}</span> {plainStudyText(item.text)}
                </div>
              ))}
            </div> : null}
            <ExamReferenceList entries={q.referenceEntries} />
            <div className="space-y-2" role="group" aria-label="선택지">
              {isTableComposite ? (
                <TableComboChoiceRows
                  comboChoices={enriched.comboChoices}
                  tableHeader={enriched.tableHeader}
                  stem={enriched.stem}
                  year={enriched.year}
                  questionNo={enriched.questionNo}
                  correctChoice={answerKeyString(enriched)}
                  revealed={false}
                  interactive
                  selectedNo={selected ? Number(selected) : null}
                  onSelect={(no) => onSelect(q.questionNo, String(no))}
                />
              ) : (
                q.comboChoices.map((choice) => (
                  <button
                    key={choice.no}
                    type="button"
                    onClick={() => onSelect(q.questionNo, String(choice.no))}
                    className={`flex w-full items-start gap-2 rounded-[var(--radius-buttons)] border px-4 py-2.5 text-left font-display text-body-sm transition-colors ${
                      selected === String(choice.no)
                        ? "border-carbon bg-snow text-ink"
                        : "border-mist text-ink hover:bg-snow"
                    }`}
                  >
                    <span className="font-semibold">{choice.label}</span>
                    <span>{plainStudyText(choice.text)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {q.items.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(q.questionNo, item.key)}
                className={`flex w-full items-start gap-2 rounded-[var(--radius-buttons)] border px-4 py-2.5 text-left font-display text-body-sm transition-colors ${
                  selected === item.key
                    ? "border-carbon bg-snow text-ink"
                    : "border-mist text-ink hover:bg-snow"
                }`}
              >
                <span className="font-semibold">{item.label}</span>
                {originalMaterial?.choiceImages?.[item.key] ? (
                  <span>
                    <span className="sr-only">{plainStudyText(item.text)}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 원본 시험지 선지 그림(수식) */}
                    <img src={originalMaterial.choiceImages[item.key]} alt={plainStudyText(item.text)} loading="lazy" className="h-auto max-h-16 w-auto max-w-full bg-[#fff]" />
                  </span>
                ) : (
                  <span>{plainStudyText(item.text)}</span>
                )}
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          <p className="mb-3 font-display text-body-sm text-smoke">
            내 답:{" "}
            <span className="font-medium text-ink">
              {selectedItem
                ? `${selectedItem.label} ${plainStudyText(selectedItem.text)}`
                : "미응답"}
            </span>
          </p>
          <ExamAnswerList
            items={withOriginalChoiceImages(q.items, originalMaterial)}
            correctChoice={answerKey}
            questionType={q.questionType}
            comboChoices={enriched.comboChoices}
            referenceEntries={q.referenceEntries}
            compositeLayout={enriched.compositeLayout}
            tableHeader={enriched.tableHeader}
            stem={enriched.stem}
            free
            subject={q.subject}
            year={q.year}
            questionNo={q.questionNo}
            userId={userId}
            initialAttemptResult={null}
            initialRevealed
            selectedChoice={selected}
          />
          <ExamQuestionSeoExplanations
            question={q}
            subjectLabel={ARCHIVE_SUBJECT_MAP[q.subject]}
          />
        </>
      )}
    </div>
  );
});

function MockStickyBar({
  answeredCount,
  total,
  onSubmit,
}: {
  answeredCount: number;
  total: number;
  onSubmit: (elapsedSeconds: number) => void;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-carbon bg-paper px-4 py-3">
      <div className="mx-auto flex max-w-[var(--page-max-width)] items-center justify-between gap-3">
        <span className="font-display text-body-sm text-ink">
          ⏱ {formatElapsed(elapsed)} · {answeredCount}/{total} 답변
        </span>
        <PrimaryButton onClick={() => onSubmit(elapsed)}>제출하기</PrimaryButton>
      </div>
    </div>
  );
}

export function MockExamRunner({
  subject,
  year,
  questions,
  userId,
  saveSession = false,
}: {
  subject: string;
  year: number;
  questions: ExamQuestion[];
  userId: string | null;
  saveSession?: boolean;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sessionSaved, setSessionSaved] = useState(false);

  const prepared = useMemo<PreparedQuestion[]>(
    () =>
      questions.map((q) => {
        const enriched = enrichTableCompositeQuestion(q);
        return {
          q,
          enriched,
          isStatementComposite: isStatementCompositeQuestion(enriched),
          isTableComposite: isTableCompositeQuestion(enriched),
        };
      }),
    [questions],
  );

  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => matchesCorrectChoice(answerKeyString(q), answers[q.questionNo])).length;

  const onSelect = useCallback((questionNo: number, value: string) => {
    setAnswers((a) => ({ ...a, [questionNo]: value }));
  }, []);

  const handleSubmit = useCallback(
    async (elapsedSeconds: number) => {
      setElapsed(elapsedSeconds);
      setSubmitted(true);
      trackEvent("mock_exam_submit", {
        subject,
        year,
        total,
        correct: questions.filter((q) => matchesCorrectChoice(answerKeyString(q), answers[q.questionNo])).length,
      });

      if (saveSession && userId && !sessionSaved) {
        try {
          const res = await fetch("/api/mock-exam-sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subject,
              year,
              total,
              correct: questions.filter((q) => matchesCorrectChoice(answerKeyString(q), answers[q.questionNo])).length,
              elapsedSeconds,
            }),
          });
          if (res.ok) setSessionSaved(true);
        } catch {
          // ignore save errors
        }
      }
    },
    [answers, questions, saveSession, sessionSaved, subject, total, userId, year],
  );

  const handleRestart = () => {
    setAnswers({});
    setSubmitted(false);
    setElapsed(0);
    setSessionSaved(false);
  };

  return (
    <div className={submitted ? "" : "pb-24"}>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => {
            writeChatShareDraft({
              mode: "exam",
              examId: `${subject}-${year}-mock`,
              subject,
              year,
              stem: `${ARCHIVE_SUBJECT_MAP[subject as keyof typeof ARCHIVE_SUBJECT_MAP] ?? subject} ${year}년 모의고사 같이 풀어요`,
            });
            try {
              sessionStorage.setItem(
                "bomgichul.chatShareMeta",
                `${subject}|${year}|`,
              );
              sessionStorage.setItem("bomgichul.chatShareMode", "mock");
            } catch {
              /* ignore */
            }
            window.dispatchEvent(new CustomEvent("bomgichul:open-chat"));
            const url = new URL(window.location.href);
            url.searchParams.set("chat", "1");
            window.history.replaceState({}, "", `${url.pathname}${url.search}`);
          }}
          className="rounded-full border border-[#007AFF]/30 bg-[#007AFF]/10 px-3 py-1.5 font-display text-[12px] font-semibold text-[color:light-dark(#0066D6,var(--color-carbon))]"
        >
          채팅으로 같이 풀기 초대
        </button>
      </div>
      {submitted && (
        <div className="mb-8 rounded-[var(--radius-largecards)] border border-carbon bg-paper p-6 text-center shadow-[var(--shadow-card)]">
          <p className="font-display text-body-sm text-smoke">{year}년 시험 모드 결과</p>
          <p className="mt-2 font-display text-heading-sm font-bold text-ink">
            {total}문제 중 <span className="text-[color:light-dark(#6366f1,var(--color-carbon))]">{correctCount}개</span> 정답
          </p>
          <p className="mt-1 font-display text-body-sm text-smoke">
            소요 시간 {formatElapsed(elapsed)}
            {sessionSaved && " · 기록 저장됨"}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={handleRestart}>다시 풀기</PrimaryButton>
            <OutlineButton href={`/exam/${subject}/${year}`}>문항 목록으로</OutlineButton>
            <button
              type="button"
              onClick={() => {
                writeChatShareDraft({
                  mode: "mock_result",
                  subject,
                  subjectLabel:
                    ARCHIVE_SUBJECT_MAP[subject as keyof typeof ARCHIVE_SUBJECT_MAP] ??
                    subject,
                  year,
                  total,
                  correct: correctCount,
                  elapsedSec: elapsed,
                  href: `/exam/${subject}/${year}/mock`,
                });
                window.dispatchEvent(new CustomEvent("bomgichul:open-chat"));
                const url = new URL(window.location.href);
                url.searchParams.set("chat", "1");
                window.history.replaceState({}, "", `${url.pathname}${url.search}`);
              }}
              className="rounded-full border border-[#007AFF]/30 bg-[#007AFF]/10 px-4 py-2 font-display text-[13px] font-semibold text-[color:light-dark(#0066D6,var(--color-carbon))]"
            >
              채팅에 결과 공유
            </button>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {prepared.map((row) => (
          <MockQuestionCard
            key={row.q.questionNo}
            prepared={row}
            selected={answers[row.q.questionNo]}
            submitted={submitted}
            userId={userId}
            onSelect={onSelect}
          />
        ))}
      </div>

      {!submitted && (
        <MockStickyBar
          key="running"
          answeredCount={answeredCount}
          total={total}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
