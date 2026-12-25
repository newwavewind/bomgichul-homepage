"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readWebStudy, type StudyEntry } from "@/lib/web-study";

type GuestSummary = {
  recent: StudyEntry;
  solvedCount: number;
  wrongCount: number;
  accuracy: number;
};

/**
 * 비로그인 재방문자에게 localStorage 학습 기록(bom:web-study:v1:guest)만으로
 * 서버·DB 호출 없이 「이어서 풀기」 카드를 보여준다. 첫 방문자는 null 반환.
 */
export function GuestContinueStudying() {
  const [summary, setSummary] = useState<GuestSummary | null>(null);

  useEffect(() => {
    const sync = () => {
      const data = readWebStudy("guest");
      const solved = data.entries.filter((e) => e.result === "correct" || e.result === "wrong");
      const recent = data.entries.at(-1);
      if (!recent) {
        setSummary(null);
        return;
      }
      const wrongCount = solved.filter((e) => e.result === "wrong").length;
      const correctCount = solved.length - wrongCount;
      setSummary({
        recent,
        solvedCount: solved.length,
        wrongCount,
        accuracy: solved.length ? Math.round((correctCount / solved.length) * 100) : 0,
      });
    };
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("bom:web-study", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("bom:web-study", sync);
    };
  }, []);

  if (!summary) return null;

  return (
    <section
      className="mx-auto mb-10 max-w-5xl rounded-[24px] border border-mist bg-paper p-5 shadow-[var(--shadow-subtle)] md:p-7"
      aria-labelledby="guest-continue-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-[12px] font-semibold tracking-[0.04em] text-ios-blue">
            최근 학습 이어하기 · 기기 저장
          </p>
          <h2
            id="guest-continue-title"
            className="mt-1 truncate font-display text-[20px] font-semibold tracking-tight text-ink md:text-[24px]"
          >
            {summary.recent.title}
          </h2>
          <p className="mt-1 font-display text-[13px] text-smoke">
            {summary.solvedCount > 0
              ? `이 기기에서 ${summary.solvedCount}문항 풀이 · 정답률 ${summary.accuracy}% · 오답 ${summary.wrongCount}문항`
              : "방금 보던 문제로 바로 돌아갈 수 있어요."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={summary.recent.href}
            className="inline-flex min-h-11 items-center rounded-full bg-ios-blue px-5 font-display text-body-sm font-semibold text-paper transition-opacity hover:opacity-90"
          >
            이어 풀기 →
          </Link>
          <Link
            href="/study-tools"
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full border border-mist bg-white px-4 font-display text-body-sm font-semibold text-ink transition-colors hover:border-carbon"
          >
            오답·기록 보기
          </Link>
        </div>
      </div>
    </section>
  );
}
