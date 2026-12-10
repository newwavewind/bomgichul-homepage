"use client";

import { useEffect, useMemo, useState } from "react";
import type { ExamAnswerState } from "@/components/exam/ExamOxQuestion";
import { PracticeQuestionFrame } from "@/components/exam/PracticeQuestionFrame";
import { trackEvent } from "@/lib/analytics";
import type { ExamTrackExam } from "@/lib/exam-track/types";
import { formatExamRefLabel } from "@/lib/exam-track/sourceLabel";
import { tocKey } from "@/lib/exam-track/toc";
import { TrackPracticeQuestion } from "./TrackPracticeQuestion";

function formatElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function gradeExam(exam: ExamTrackExam, selected: number | null): "correct" | "wrong" | "blank" {
  if (selected === null) return "blank";
  const accepted =
    exam.correctChoices && exam.correctChoices.length
      ? exam.correctChoices
      : exam.correctChoice !== undefined
        ? [exam.correctChoice]
        : [];
  if (!accepted.length) return "blank";
  return accepted.includes(selected) ? "correct" : "wrong";
}

/**
 * 시험 트랙 모의고사 — 최신 회차 한 벌을 타이머 아래 순차로 풀고 제출 뒤 성적표를 본다.
 * 공인중개사 MockExamRunner 와 같은 「고르기 → 제출 → 채점」 흐름이다.
 */
export function TrackMockExam({
  scope,
  exams,
  loginNextFor,
  onSubmitAttempts,
}: {
  scope: string;
  exams: ExamTrackExam[];
  loginNextFor: (exam: ExamTrackExam) => string;
  onSubmitAttempts: (rows: { exam: ExamTrackExam; result: "correct" | "wrong" }[]) => void | Promise<void>;
}) {
  const questions = useMemo(
    () => [...exams].sort((a, b) => a.questionNo - b.questionNo),
    [exams],
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamAnswerState>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [submitted]);

  const current = questions[index] ?? null;
  const currentKey = current ? tocKey(current) : "";
  const answeredCount = questions.filter((exam) => answers[tocKey(exam)]?.selected != null).length;

  const results = useMemo(() => {
    if (!submitted) return null;
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    for (const exam of questions) {
      const grade = gradeExam(exam, answers[tocKey(exam)]?.selected ?? null);
      if (grade === "correct") correct += 1;
      else if (grade === "wrong") wrong += 1;
      else blank += 1;
    }
    return { correct, wrong, blank, total: questions.length };
  }, [answers, questions, submitted]);

  const submit = () => {
    if (submitted) return;
    const graded: { exam: ExamTrackExam; result: "correct" | "wrong" }[] = [];
    const nextAnswers: Record<string, ExamAnswerState> = { ...answers };
    for (const exam of questions) {
      const key = tocKey(exam);
      const selected = nextAnswers[key]?.selected ?? null;
      nextAnswers[key] = { selected, revealed: true };
      const grade = gradeExam(exam, selected);
      if (grade === "correct" || grade === "wrong") graded.push({ exam, result: grade });
    }
    setAnswers(nextAnswers);
    setSubmitted(true);
    setReviewing(false);
    setIndex(0);
    void onSubmitAttempts(graded);
    trackEvent("track_mock_exam_submit", {
      scope,
      total: questions.length,
      correct: graded.filter((row) => row.result === "correct").length,
      elapsed,
    });
  };

  const restart = () => {
    setAnswers({});
    setSubmitted(false);
    setReviewing(false);
    setElapsed(0);
    setIndex(0);
  };

  if (!questions.length) {
    return (
      <p className="mt-5 rounded-2xl border border-mist bg-paper p-6 font-display text-body text-smoke">
        모의고사로 풀 회차가 없어요.
      </p>
    );
  }

  const sessionLabel = formatExamRefLabel(scope, questions[0].year, questions[0].sourceCode);

  if (submitted && results && !reviewing) {
    return (
      <div className="mt-5 mx-auto max-w-xl rounded-[var(--radius-largecards)] border border-carbon bg-paper p-8 text-center">
        <p className="font-display text-body-sm text-smoke">{sessionLabel} 모의고사 결과</p>
        <p className="mt-2 font-display text-heading-sm font-bold text-ink">
          {results.total}문제 중{" "}
          <span className="text-[color:light-dark(#6366f1,var(--color-carbon))]">{results.correct}개</span> 정답
        </p>
        <p className="mt-1 font-display text-body-sm text-smoke">
          오답 {results.wrong} · 미응답 {results.blank} · 소요 {formatElapsed(elapsed)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setReviewing(true)}
            className="rounded-full bg-carbon px-5 py-2.5 font-display text-body-sm font-semibold text-paper"
          >
            문항 해설 보기
          </button>
          <button
            type="button"
            onClick={restart}
            className="rounded-full border border-mist bg-paper px-5 py-2.5 font-display text-body-sm font-semibold text-ink"
          >
            다시 풀기
          </button>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className={`mt-5 ${submitted ? "" : "pb-24"}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mist bg-paper px-4 py-3">
        <p className="font-display text-body-sm font-semibold text-ink">
          {sessionLabel} 모의고사 · {questions.length}문제
        </p>
        <p className="font-display text-body-sm text-smoke">
          {submitted ? `결과 검토 중 · ${formatElapsed(elapsed)}` : `⏱ ${formatElapsed(elapsed)} · ${answeredCount}/${questions.length} 답변`}
        </p>
      </div>

      {submitted && results ? (
        <div className="mb-5 rounded-2xl border border-carbon bg-paper px-5 py-4 text-center">
          <p className="font-display text-body-sm text-smoke">{sessionLabel} 성적</p>
          <p className="mt-1 font-display text-heading-sm font-bold text-ink">
            {results.correct}/{results.total} 정답 ({Math.round((results.correct / results.total) * 100)}%)
          </p>
          <button type="button" onClick={() => setReviewing(false)} className="mt-3 font-display text-body-sm font-semibold text-ios-blue">
            성적표만 보기
          </button>
        </div>
      ) : null}

      <PracticeQuestionFrame
        index={index}
        total={questions.length}
        finishOnLast={!submitted}
        onPrevious={() => setIndex((value) => Math.max(0, value - 1))}
        onNext={() => {
          if (!submitted && index + 1 >= questions.length) {
            submit();
            return;
          }
          setIndex((value) => Math.min(value + 1, questions.length - 1));
        }}
      >
        <div className="mb-4 flex items-center justify-between font-display text-body-sm text-fog">
          <span>
            {index + 1} / {questions.length} · {formatExamRefLabel(scope, current.year, current.sourceCode, current.questionNo)}
          </span>
          {submitted ? (
            <span className="font-semibold text-ink">
              {gradeExam(current, answers[currentKey]?.selected ?? null) === "correct"
                ? "정답"
                : gradeExam(current, answers[currentKey]?.selected ?? null) === "wrong"
                  ? "오답"
                  : "미응답"}
            </span>
          ) : null}
        </div>
        <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-mist">
          <div
            className="h-full rounded-full bg-[#6366f1] transition-all"
            style={{ width: `${((index + 1) / questions.length) * 100}%` }}
          />
        </div>
        <TrackPracticeQuestion
          key={currentKey}
          exam={current}
          loginNext={loginNextFor(current)}
          initialAttemptResult={null}
          keyboardShortcuts
          deferReveal={!submitted}
          answerState={answers[currentKey] ?? { selected: null, revealed: false }}
          onAnswerStateChange={(answer) => {
            if (submitted) return;
            setAnswers((previous) => ({
              ...previous,
              [currentKey]: { selected: answer.selected, revealed: false },
            }));
          }}
        />
      </PracticeQuestionFrame>

      {!submitted ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-carbon bg-paper py-3 pl-4 pr-[84px]">
          {/* 오른쪽 84px(여백 16 + 채팅 단추 56 + 사이 12)은 채팅 단추 자리로 비운다. 문항 상세 아래 줄(.web-question-nav)과 같은 셈이다. */}
          <div className="mx-auto flex max-w-[var(--page-max-width)] items-center justify-between gap-3">
            <span className="font-display text-body-sm text-ink">
              ⏱ {formatElapsed(elapsed)} · {answeredCount}/{questions.length} 답변
            </span>
            <button
              type="button"
              onClick={submit}
              className="rounded-full bg-carbon px-5 py-2.5 font-display text-body-sm font-semibold text-paper"
            >
              제출하기
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={restart}
            className="rounded-full border border-mist bg-paper px-5 py-2.5 font-display text-body-sm font-semibold text-ink"
          >
            다시 풀기
          </button>
        </div>
      )}
    </div>
  );
}
