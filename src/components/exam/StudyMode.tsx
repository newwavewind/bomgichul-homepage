"use client";

import { useState, useSyncExternalStore } from "react";
import { plainStudyText } from "@/lib/study-text";
import type { ExamOxItem } from "./ExamOxQuestion";

const modes = { solve: "문제 풀기", analyze: "선지 분석", read: "해설 읽기" };
type Mode = keyof typeof modes;
const key = "bom.study.mode.v1";
const event = "bom:study-mode";
let memory: Mode | undefined;
function snapshot(): Mode {
  if (memory) return memory;
  try {
    const value = window.localStorage.getItem(key);
    if (value === "read" || value === "analyze") return value;
  } catch { /* Private browsing can disable storage. */ }
  return "solve";
}
function subscribe(notify: () => void) {
  window.addEventListener(event, notify);
  return () => window.removeEventListener(event, notify);
}
export function useStudyMode(enabled: boolean): Mode {
  const value = useSyncExternalStore(subscribe, snapshot, () => "solve" as const);
  return enabled ? value : "solve";
}
function select(value: Mode) {
  memory = value;
  try { window.localStorage.setItem(key, value); } catch { /* Keep the mode in this tab. */ }
  window.dispatchEvent(new Event(event));
}

export function StudyModes({ mode }: { mode: Mode }) {
  return <div className="study-modes" role="group" aria-label="학습 방식">
    {(Object.keys(modes) as Mode[]).map(id =>
      <button key={id} type="button" aria-pressed={mode === id} onClick={() => select(id)}>{modes[id]}</button>)}
  </div>;
}

export function AnalyzeChoices({ items }: { items: ExamOxItem[] }) {
  const [checks, setChecks] = useState<Record<string, string>>({});
  return <section aria-label="선지별 판단" className="divide-y divide-mist">
    {items.map(item => {
      const answer = item.answer?.trim().toUpperCase();
      const check = checks[item.key];
      const choices = answer === "O" || answer === "X" ? ["O", "X"] : ["해설 보기"];
      return <div key={item.key} className="py-4 leading-7">
        <p><strong>{item.label} </strong>{plainStudyText(item.text)}</p>
        <div className="mt-2 flex gap-2">
          {choices.map(choice => <button type="button" key={choice}
            className="min-h-10 min-w-12 rounded-lg border border-mist px-3 aria-pressed:bg-snow"
            aria-pressed={check === choice} aria-label={item.label + " " + choice}
            onClick={() => setChecks(v => ({...v,[item.key]:check === choice ? "" : choice}))}>{choice}</button>)}
        </div>
        {check && <div className="mt-2 text-sm leading-6" role="status">
          {choices.length === 2 && <strong>{check === answer ? "맞았어요." : "다시 살펴보세요."} 정답 {answer} </strong>}
          {item.explanation ? plainStudyText(item.explanation) : "해설 읽기에서 전체 내용을 확인하세요."}
        </div>}
      </div>;
    })}
  </section>;
}
