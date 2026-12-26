"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readWebStudy } from "@/lib/web-study";

interface ExamQuestionJumpBarProps {
  questionNos: number[];
  current: number;
  /** 문항 번호만 붙이면 되는 경로 접두사 (예: /public-service/exam/foo/2026/국가직) */
  hrefBase: string;
  label?: string;
}

function readLocalStatuses(base: string): Record<number, "correct" | "wrong"> {
  const map: Record<number, "correct" | "wrong"> = {};
  if (typeof window === "undefined") return map;
  try {
    const actors = new Set<string>(["guest"]);
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key?.startsWith("bom:web-study:v1:")) {
        actors.add(key.slice("bom:web-study:v1:".length));
      }
    }
    const prefix = `${base}/`;
    const decodedPrefix = (() => {
      try {
        return `${decodeURIComponent(base)}/`;
      } catch {
        return prefix;
      }
    })();
    for (const actor of actors) {
      for (const entry of readWebStudy(actor).entries) {
        if (entry.result !== "correct" && entry.result !== "wrong") continue;
        let href = entry.href;
        try {
          href = decodeURIComponent(entry.href);
        } catch {
          /* ignore */
        }
        const matched = href.startsWith(decodedPrefix)
          ? href.slice(decodedPrefix.length)
          : entry.href.startsWith(prefix)
            ? entry.href.slice(prefix.length)
            : null;
        if (matched && /^\d+$/.test(matched)) {
          map[Number(matched)] = entry.result;
        }
      }
    }
  } catch {
    /* ignore */
  }
  return map;
}

export function ExamQuestionJumpBar({
  questionNos,
  current,
  hrefBase,
  label = "문항",
}: ExamQuestionJumpBarProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLAnchorElement>(null);
  const base = hrefBase.replace(/\/$/, "");
  const [statuses, setStatuses] = useState<Record<number, "correct" | "wrong">>({});

  useEffect(() => {
    const sync = () => setStatuses(readLocalStatuses(base));
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("bom:web-study", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("bom:web-study", sync);
    };
  }, [base]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const chip = currentRef.current;
    if (!scroller || !chip) return;
    const rawLeft = chip.offsetLeft - (scroller.clientWidth - chip.offsetWidth) / 2;
    scroller.scrollTo({ left: rawLeft < 24 ? 0 : rawLeft });
  }, [current, questionNos]);

  if (questionNos.length <= 1) return null;

  const index = questionNos.indexOf(current);
  const position = index >= 0 ? index + 1 : current;
  let correctCount = 0;
  let wrongCount = 0;
  for (const no of questionNos) {
    if (statuses[no] === "correct") correctCount += 1;
    else if (statuses[no] === "wrong") wrongCount += 1;
  }

  return (
    <nav
      className="mt-4 rounded-2xl border border-mist bg-white px-2.5 py-2 shadow-[var(--shadow-subtle)]"
      aria-label="문항 바로가기"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <p className="font-display text-[11px] font-semibold tracking-wide text-slate-500">
            문항 바로가기
          </p>
          {correctCount + wrongCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-semibold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">O {correctCount}</span>
              <span className="text-rose-600 dark:text-rose-400">X {wrongCount}</span>
            </span>
          ) : null}
        </div>
        <p className="font-display text-[11px] font-medium tabular-nums text-slate-500">
          {position}/{questionNos.length} {label}
        </p>
      </div>
      <div
        ref={scrollerRef}
        className="relative flex gap-1 overflow-x-auto overscroll-x-contain px-1 py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="list"
      >
        {questionNos.map((no) => {
          const isCurrent = no === current;
          const status = statuses[no];
          const tone = isCurrent
            ? "bg-[#007AFF] text-white shadow-[0_1px_4px_rgba(0,122,255,0.35)]"
            : status === "correct"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300/90 hover:bg-emerald-100/70 dark:bg-emerald-950/45 dark:text-emerald-300 dark:ring-emerald-700/70"
              : status === "wrong"
                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-300/90 hover:bg-rose-100/70 dark:bg-rose-950/45 dark:text-rose-300 dark:ring-rose-700/70"
                : "bg-white text-slate-700 ring-1 ring-slate-200/90 hover:bg-snow hover:text-ink";
          const statusSuffix = status === "correct" ? " (정답)" : status === "wrong" ? " (오답)" : "";
          return (
            <Link
              key={no}
              href={`${base}/${no}`}
              prefetch={false}
              ref={isCurrent ? currentRef : undefined}
              role="listitem"
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`${no}번${isCurrent ? " (현재)" : ""}${statusSuffix}`}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg font-display text-[13px] font-semibold tabular-nums transition-colors ${tone}`}
            >
              {no}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
