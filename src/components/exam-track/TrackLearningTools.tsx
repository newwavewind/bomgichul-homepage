"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ExamAnswerState } from "@/components/exam/ExamOxQuestion";
import { PracticeQuestionFrame } from "@/components/exam/PracticeQuestionFrame";
import { TrackMockExam } from "./TrackMockExam";
import { TrackPracticeQuestion } from "./TrackPracticeQuestion";
import { TrackRandomPractice } from "./TrackRandomPractice";
import type { TrackSubjectToc } from "@/lib/exam-track/toc";
import { useMe } from "@/lib/client-session";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ExamTrackExam } from "@/lib/exam-track/types";
import { examRenderKind } from "@/lib/exam-track/exam-render";
import { formatExamRefLabel } from "@/lib/exam-track/sourceLabel";
import { compareExamSessionsNewestFirst } from "@/lib/exam-track/session-order";
import { tocKey } from "@/lib/exam-track/toc";

type Mode = "random" | "wrong" | "review" | "bookmarks" | "mock" | "stats";
type Attempt = { subject: string; year: number; question_no: number; result: "correct" | "wrong" };
type Bookmark = { subject: string; year: number; question_no: number };
type ReviewMemo = Bookmark & { content: string };

const MODE_LABELS: { id: Mode; label: string; icon: string }[] = [
  { id: "random", label: "랜덤 문제", icon: "🎲" },
  { id: "wrong", label: "오답노트", icon: "📕" },
  { id: "review", label: "오늘의 복습", icon: "📅" },
  { id: "bookmarks", label: "북마크", icon: "★" },
  { id: "mock", label: "모의고사", icon: "⏱" },
  { id: "stats", label: "학습 통계", icon: "📊" },
];

function storageSubject(scope: string, subjectId: string, sourceCode: string) {
  return `${scope}:${subjectId}:${sourceCode}`;
}

function examKey(exam: ExamTrackExam) {
  return `${exam.sourceCode}:${exam.year}:${exam.questionNo}`;
}

function rowKey(row: Pick<Attempt | Bookmark, "subject" | "year" | "question_no">) {
  const source = row.subject.split(":").slice(2).join(":");
  return `${source}:${row.year}:${row.question_no}`;
}

function seededDaily<T>(items: T[], seed: string, count: number) {
  let hash = [...seed].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const swap = hash % (index + 1);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy.slice(0, count);
}

function accuracyColor(accuracy: number) {
  if (accuracy >= 80) return "bg-[#6366f1]";
  if (accuracy >= 60) return "bg-[#818cf8]";
  if (accuracy >= 40) return "bg-[#f59e0b]";
  return "bg-[#ef4444]";
}

export function TrackLearningTools({
  scope,
  subjectId,
  basePath,
  exams: allExams,
  toc = null,
  proTools,
}: {
  scope: "public_service" | "police" | "firefighter" | "housing" | "social_worker" | "history" | "english" | "gugeo" | "haengjeongsa" | "semusa" | "sanan" | "sonhae" | "nomusa" | "gyeongbi" | "gamjeong" | "mullyu" | "youth";
  subjectId: string;
  basePath: string;
  exams: ExamTrackExam[];
  /** 교재 목차(편 → 장) — 랜덤 문제 단원 필터에 쓴다. 없으면 문항 분류로 세운다 */
  toc?: TrackSubjectToc | null;
  proTools?: React.ReactNode;
}) {
  /*
   * 로그인 상태를 서버 프롭으로 받지 않고 스스로 알아낸다 — 페이지가 쿠키를
   * 읽으면 과목 페이지 전체가 동적 렌더가 되어 CDN 캐시가 죽기 때문이다.
   * pending 동안에는 로그인 안내를 그리지 않는다(로그인해 둔 사람에게
   * 로그인 버튼이 깜빡 보이면 안 된다).
   */
  const { pending, user } = useMe();
  const userId = user?.id ?? null;
  const [mode, setMode] = useState<Mode | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [reviewMemos, setReviewMemos] = useState<ReviewMemo[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamAnswerState>>({});
  const [personalDataLoaded, setPersonalDataLoaded] = useState(false);
  /**
   * 복습·오답·북마크 목록은 모드에 들어갈 때 한 번만 잡는다.
   * 채점·북마크할 때마다 attempt/bookmark 로 다시 섞으면, 같은 자리에서
   * 다른 문항이 나와 「정답 확인」 직후·북마크 직후에 다음 문제로 튕긴다.
   */
  const [sessionPool, setSessionPool] = useState<{ mode: Mode; exams: ExamTrackExam[] } | null>(null);
  const canLoadPersonalData = Boolean(userId) && isSupabaseConfigured();
  const loading = canLoadPersonalData && !personalDataLoaded;
  const prefix = `${scope}:${subjectId}:`;
  const loginHref = `/login?next=${encodeURIComponent(`${basePath}/exam/${subjectId}`)}`;

  useEffect(() => {
    if (pending || !userId || !canLoadPersonalData) return;
    let active = true;
    const supabase = createClient();
    void Promise.all([
      supabase.from("question_attempts").select("subject,year,question_no,result").eq("user_id", userId).like("subject", `${prefix}%`),
      supabase.from("question_bookmarks").select("subject,year,question_no").eq("user_id", userId).like("subject", `${prefix}%`),
      supabase.from("question_public_memos").select("subject,year,question_no,content").eq("user_id", userId).like("subject", `${prefix}%`),
    ]).then(([{ data: attemptRows }, { data: bookmarkRows }, { data: memoRows }]) => {
      if (!active) return;
      setAttempts((attemptRows ?? []) as Attempt[]);
      setBookmarks((bookmarkRows ?? []) as Bookmark[]);
      setReviewMemos((memoRows ?? []) as ReviewMemo[]);
      setPersonalDataLoaded(true);
    });
    return () => { active = false; };
  }, [canLoadPersonalData, pending, prefix, userId]);

  const attemptMap = useMemo(() => new Map(attempts.map((row) => [rowKey(row), row.result])), [attempts]);
  const bookmarkSet = useMemo(() => new Set(bookmarks.map(rowKey)), [bookmarks]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

  const livePool = useMemo(() => {
    if (!mode) return [];
    // 선택지를 고르는 도구라 객관식만 담는다. 주관식(단답형)은 상세 페이지에서만 본다.
    const exams = allExams.filter((exam) => examRenderKind(exam) === "objective");
    if (mode === "wrong") return exams.filter((exam) => attemptMap.get(examKey(exam)) === "wrong");
    if (mode === "bookmarks") return exams.filter((exam) => bookmarkSet.has(examKey(exam)));
    if (mode === "review") {
      const priority = exams.filter((exam) => attemptMap.get(examKey(exam)) === "wrong" || bookmarkSet.has(examKey(exam)));
      const remaining = exams.filter((exam) => !priority.includes(exam));
      return seededDaily([...priority, ...remaining], `${today}:${prefix}`, 10);
    }
    if (mode === "mock") {
      const sessions = [
        ...new Map(
          exams.map((exam) => [`${exam.year}|${exam.sourceCode}`, { year: exam.year, sourceCode: exam.sourceCode }]),
        ).values(),
      ].sort(compareExamSessionsNewestFirst);
      const latest = sessions[0];
      if (!latest) return [];
      return exams
        .filter((exam) => exam.year === latest.year && exam.sourceCode === latest.sourceCode)
        .sort((a, b) => a.questionNo - b.questionNo);
    }
    return [];
  }, [allExams, attemptMap, bookmarkSet, mode, prefix, today]);

  useEffect(() => {
    if (!mode || mode === "stats" || mode === "random" || mode === "mock") return;
    if (canLoadPersonalData && !personalDataLoaded) return;
    setSessionPool((prev) => {
      if (prev?.mode === mode) return prev;
      return { mode, exams: livePool };
    });
  }, [mode, livePool, canLoadPersonalData, personalDataLoaded]);

  const pool =
    mode && mode !== "stats" && mode !== "random" && mode !== "mock" && sessionPool?.mode === mode
      ? sessionPool.exams
      : livePool;

  const current = pool[index] ?? null;
  const currentAnswerKey = current ? tocKey(current) : "";
  const selectMode = (next: Mode) => {
    setMode(next);
    setIndex(0);
    setSessionPool(null);
    setAnswers({});
  };

  const saveAttempt = async (exam: ExamTrackExam, result: "correct" | "wrong") => {
    if (!userId || !isSupabaseConfigured()) return;
    const subject = storageSubject(scope, subjectId, exam.sourceCode);
    const supabase = createClient();
    await supabase.from("question_attempts").upsert(
      { user_id: userId, subject, year: exam.year, question_no: exam.questionNo, result },
      { onConflict: "user_id,subject,year,question_no" },
    );
    setAttempts((rows) => [...rows.filter((row) => rowKey(row) !== examKey(exam)), { subject, year: exam.year, question_no: exam.questionNo, result }]);
  };

  const toggleBookmark = async (exam: ExamTrackExam) => {
    if (!userId || !isSupabaseConfigured()) return;
    const subject = storageSubject(scope, subjectId, exam.sourceCode);
    const active = bookmarkSet.has(examKey(exam));
    const supabase = createClient();
    if (active) {
      await supabase.from("question_bookmarks").delete().eq("user_id", userId).eq("subject", subject).eq("year", exam.year).eq("question_no", exam.questionNo);
      setBookmarks((rows) => rows.filter((row) => rowKey(row) !== examKey(exam)));
    } else {
      await supabase.from("question_bookmarks").insert({ user_id: userId, subject, year: exam.year, question_no: exam.questionNo });
      setBookmarks((rows) => [...rows, { subject, year: exam.year, question_no: exam.questionNo }]);
    }
  };

  const correct = attempts.filter((row) => row.result === "correct").length;
  const wrong = attempts.filter((row) => row.result === "wrong").length;
  const total = correct + wrong;
  const reviewItemCount = bookmarks.length + reviewMemos.length;
  const reviewPdfHref = `/api/review-pdf/track/${scope}/${subjectId}`;

  const sessionStats = useMemo(() => {
    const map = new Map<string, { label: string; correct: number; wrong: number }>();
    for (const row of attempts) {
      const source = row.subject.split(":").slice(2).join(":") || "회차";
      const label = formatExamRefLabel(scope, row.year, source);
      const key = `${row.year}|${source}`;
      const entry = map.get(key) ?? { label, correct: 0, wrong: 0 };
      if (row.result === "correct") entry.correct += 1;
      else entry.wrong += 1;
      map.set(key, entry);
    }
    return [...map.entries()]
      .map(([key, entry]) => {
        const count = entry.correct + entry.wrong;
        return {
          key,
          label: entry.label,
          correct: entry.correct,
          wrong: entry.wrong,
          total: count,
          accuracy: count ? Math.round((entry.correct / count) * 100) : 0,
        };
      })
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  }, [attempts, scope]);

  const categoryStats = useMemo(() => {
    const byKey = new Map(allExams.map((exam) => [examKey(exam), exam]));
    const map = new Map<string, { correct: number; wrong: number }>();
    for (const row of attempts) {
      const exam = byKey.get(rowKey(row));
      const category = exam?.category?.trim() || exam?.subcategory?.trim() || "미분류";
      const entry = map.get(category) ?? { correct: 0, wrong: 0 };
      if (row.result === "correct") entry.correct += 1;
      else entry.wrong += 1;
      map.set(category, entry);
    }
    return [...map.entries()]
      .map(([category, entry]) => {
        const count = entry.correct + entry.wrong;
        return {
          category,
          correct: entry.correct,
          wrong: entry.wrong,
          total: count,
          accuracy: count ? Math.round((entry.correct / count) * 100) : 0,
        };
      })
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  }, [allExams, attempts]);

  const needsLogin = Boolean(mode && mode !== "random" && !pending && !userId);
  const showPractice =
    Boolean(userId && current && mode && mode !== "stats" && mode !== "random" && mode !== "mock" && !loading);

  return (
    <section className="mt-10 pt-8" id="learning-tools">
      <div className="flex justify-end">
        {pending ? (
          <span className="rounded-full border border-mist px-4 py-2 font-display text-body-sm font-semibold text-fog">📒 복습 PDF</span>
        ) : !userId ? (
          <Link href={loginHref} className="rounded-full border border-carbon px-4 py-2 font-display text-body-sm font-semibold text-ink">복습 PDF 저장 · 로그인</Link>
        ) : loading ? (
          <span className="rounded-full border border-mist px-4 py-2 font-display text-body-sm font-semibold text-fog">📒 복습 PDF</span>
        ) : reviewItemCount === 0 ? (
          <span className="rounded-full border border-mist px-4 py-2 font-display text-body-sm font-semibold text-fog">복습 PDF (북마크·메모 없음)</span>
        ) : (
          <a href={reviewPdfHref} className="rounded-full border border-carbon px-4 py-2 font-display text-body-sm font-semibold text-ink">복습 PDF 저장</a>
        )}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fit,minmax(7rem,1fr))]">
        {MODE_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={mode === item.id}
            onClick={() => selectMode(item.id)}
            className={`rounded-2xl border px-3 py-3 font-display text-body-sm font-semibold ${mode === item.id ? "border-ios-blue bg-ios-blue/[0.08] text-ios-blue" : "border-mist bg-paper text-ink hover:border-carbon"}`}
          >
            <span aria-hidden className="mr-1">{item.icon}</span>{item.label}
          </button>
        ))}
        {proTools}
      </div>
      {/* 랜덤 문제는 공인중개사처럼 로그인 없이도 연도·단원을 골라 푼다(2026-10-21) */}
      {mode === "random" ? (
        <TrackRandomPractice
          scope={scope}
          exams={allExams.filter((exam) => examRenderKind(exam) === "objective")}
          toc={toc}
          loginNextFor={(exam) => `${basePath}/exam/${subjectId}/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`}
          attemptOf={(exam) => attemptMap.get(examKey(exam)) ?? null}
          onAttempt={(exam, result) => saveAttempt(exam, result)}
        />
      ) : null}
      {needsLogin ? (
        <div className="mt-5 rounded-2xl border border-ios-blue/25 bg-ios-blue/[0.06] p-6 text-center">
          <p className="font-display text-body font-semibold text-ink">
            로그인하면 학습 기록·오답노트·북마크·복습·모의고사·PDF를
            결제 없이 쓸 수 있어요. 랜덤 문제는 로그인 없이 바로 풀 수 있습니다.
          </p>
          <Link href={loginHref} className="mt-4 inline-flex rounded-full bg-ios-blue px-5 py-2.5 font-display text-body-sm font-semibold text-white">무료로 로그인</Link>
        </div>
      ) : (pending || loading) && mode && mode !== "random" ? (
        <div className="mt-5 space-y-3" aria-busy="true" aria-label="학습 기록 불러오는 중">
          <div className="h-24 animate-pulse rounded-2xl bg-snow" />
          <div className="h-40 animate-pulse rounded-2xl bg-snow" />
        </div>
      ) : null}
      {userId && mode === "stats" ? (
        <div className="mt-5 space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            {([["풀이", total], ["정답", correct], ["오답", wrong], ["정답률", total ? `${Math.round((correct / total) * 100)}%` : "—"]] as const).map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-mist bg-paper p-5">
                <p className="font-display text-body-sm text-fog">{label}</p>
                <p className="mt-2 font-display text-[26px] font-semibold text-ink">{value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-mist bg-paper p-5">
            <p className="mb-3 font-display text-[12px] font-semibold uppercase tracking-wide text-fog">회차·출처별 정답률</p>
            {sessionStats.length === 0 ? (
              <p className="font-display text-body-sm text-smoke">아직 채점 기록이 없어요.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {sessionStats.slice(0, 12).map((row) => (
                  <div key={row.key} className="rounded-[var(--radius-buttons)] border border-mist px-3 py-3">
                    <p className="font-display text-[12px] text-fog">{row.label}</p>
                    <p className="mt-1 font-display text-body-sm font-bold text-ink">{row.accuracy}%</p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist">
                      <div className={`h-full rounded-full ${accuracyColor(row.accuracy)}`} style={{ width: `${row.accuracy}%` }} />
                    </div>
                    <p className="mt-1 font-display text-[11px] text-smoke">{row.correct}/{row.total}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-mist bg-paper p-5">
            <p className="mb-3 font-display text-[12px] font-semibold uppercase tracking-wide text-fog">단원별 약점</p>
            {categoryStats.length === 0 ? (
              <p className="font-display text-body-sm text-smoke">단원 분류가 있는 풀이 기록이 아직 없어요.</p>
            ) : (
              <div className="space-y-3">
                {categoryStats.slice(0, 12).map((row) => (
                  <div key={row.category}>
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <span className="font-display text-body-sm font-medium text-ink">{row.category}</span>
                      <span className="font-display text-[12px] text-smoke">{row.accuracy}% ({row.correct}/{row.total})</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-mist">
                      <div className={`h-full rounded-full ${accuracyColor(row.accuracy)}`} style={{ width: `${row.accuracy}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
      {userId && mode === "mock" && !loading ? (
        <TrackMockExam
          scope={scope}
          exams={pool}
          loginNextFor={(exam) => `${basePath}/exam/${subjectId}/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`}
          onSubmitAttempts={async (rows) => {
            for (const row of rows) await saveAttempt(row.exam, row.result);
          }}
        />
      ) : null}
      {userId && mode && mode !== "stats" && mode !== "random" && mode !== "mock" && !current && !loading ? (
        <p className="mt-5 rounded-2xl border border-mist bg-paper p-6 font-display text-body text-smoke">아직 표시할 문제가 없어요. 먼저 기출문제를 풀어 주세요.</p>
      ) : null}
      {showPractice && current ? (
        <div className="mt-6 rounded-[var(--radius-largecards)] border border-mist bg-paper p-5 md:p-7">
          <div className="mb-4 flex items-center justify-between gap-3 font-display text-body-sm text-fog">
            <span>
              {index + 1} / {pool.length} · {formatExamRefLabel(scope, current.year, current.sourceCode, current.questionNo)}
            </span>
            <button type="button" onClick={() => void toggleBookmark(current)} className="font-semibold text-ios-blue">
              {bookmarkSet.has(examKey(current)) ? "★ 북마크됨" : "☆ 북마크"}
            </button>
          </div>
          <PracticeQuestionFrame
            index={index}
            total={pool.length}
            finishOnLast={false}
            onPrevious={() => setIndex((value) => Math.max(0, value - 1))}
            onNext={() => setIndex((value) => Math.min(value + 1, pool.length - 1))}
          >
            <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-mist">
              <div
                className="h-full rounded-full bg-[#6366f1] transition-all"
                style={{ width: `${((index + 1) / Math.max(1, pool.length)) * 100}%` }}
              />
            </div>
            <TrackPracticeQuestion
              key={`${mode}:${examKey(current)}`}
              exam={current}
              loginNext={`${basePath}/exam/${subjectId}/${current.year}/${encodeURIComponent(current.sourceCode)}/${current.questionNo}`}
              initialAttemptResult={attemptMap.get(examKey(current)) ?? null}
              keyboardShortcuts
              answerState={answers[currentAnswerKey]}
              onAnswerStateChange={(answer) => setAnswers((previous) => ({ ...previous, [currentAnswerKey]: answer }))}
              onAttempt={(result) => saveAttempt(current, result)}
            />
          </PracticeQuestionFrame>
        </div>
      ) : null}
    </section>
  );
}
