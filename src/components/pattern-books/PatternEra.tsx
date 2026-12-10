"use client";

// 한국사 패턴 기본서 절 머리 — 「연표」 줄(누르면 근거 펼침), 같은 때 다른 나라, 시대 띠.
// 앱 사료 한국사 1.3.20 의 EraLine·EraBand 를 웹에 맞게 옮김. 연표 자료가 있는 절에만 그린다.
import { useState } from "react";
import { ERA_BAND, ERA_BAND_SHORT, centuryOf } from "@/lib/pattern-books/era";
import type { PatternSection, PatternSource } from "@/lib/pattern-books/types";
import styles from "./pattern-book.module.css";

export function PatternEraLine({ section }: { section: Pick<PatternSection, "id" | "era" | "eraSplit" | "eraParallel"> }) {
  const [open, setOpen] = useState(false);
  const era = section.era;
  const split = (section.eraSplit ?? []).filter(part => part?.label && part?.years);
  const parallel = (section.eraParallel ?? []).filter(part => part?.country && part?.label);
  if (!era?.text && !split.length) return null;
  // 왕·사건별로 나눈 연표는 가운뎃점으로 잇는 글줄
  const text = split.length ? split.map(part => `${part.label} ${part.years}`).join(" · ") : era!.text;
  const century = centuryOf(split.length ? split.map(part => `${part.years}년`).join(", ") : era!.text);
  const sources = [
    ...(era?.source ? [era.source] : []),
    ...split.map(part => part.source),
    ...parallel.flatMap(part => [part.source, part.source2]),
  ].filter((source, index, list): source is PatternSource & { href: string } =>
    Boolean(source?.href) && list.findIndex(other => other?.href === source?.href) === index);
  const foldId = `pattern-era-${section.id}`;

  return <div className={styles.era}>
    <button type="button" className={styles.eraToggle} aria-expanded={open} aria-controls={sources.length ? foldId : undefined}
      onClick={() => setOpen(value => !value)} disabled={!sources.length}>
      <span className={styles.eraKey}>연표</span>
      <span className={styles.eraValue}>{text}{century && <span className={styles.eraCentury}> ({century})</span>}</span>
      {sources.length > 0 && <span className={styles.eraCaret} aria-hidden="true">{open ? "▴" : "▾"}</span>}
    </button>
    {parallel.map((part, index) => <p key={index} className={styles.eraParallel}>
      <span className={styles.eraChip}>같은 때 {part.country}</span>
      <span>{part.label}{part.years ? (/\)$/u.test(part.label) ? ` ${part.years}` : `(${part.years})`) : ""}{part.why ? ` — ${part.why}` : ""}</span>
    </p>)}
    {sources.length > 0 && <div id={foldId} className={styles.eraFold} data-open={open ? "true" : undefined}
      aria-hidden={!open} inert={!open}>
      <div className={styles.eraSources}>
        {sources.map(source => <p key={source.href} className={styles.eraSourceRow}>
          <span className={styles.eraSourceLabel}>{source.label}</span>
          {source.body && <span className={styles.eraSourceBody}>{source.body}</span>}
          <a href={source.href} target="_blank" rel="noopener noreferrer">원문 <span aria-hidden="true">↗</span>
            <span className="sr-only"> (새 창에서 열림)</span></a>
        </p>)}
      </div>
    </div>}
  </div>;
}

/** 시대 띠 — 1~8편만. 연표가 있는 절은 그 자리에 작은 점, 없는 주제 절은 그 편 구간을 옅게 */
export function PatternEraBand({ partIndex, sectionIndex, sectionCount, dated }: {
  partIndex: number; sectionIndex: number; sectionCount: number; dated: boolean;
}) {
  if (partIndex < 0 || partIndex >= ERA_BAND.length) return null;
  const at = ((partIndex + (sectionIndex + 0.5) / Math.max(1, sectionCount)) / ERA_BAND.length) * 100;
  return <div className={styles.eraBand} role="img" aria-label={`시대 띠: ${ERA_BAND[partIndex]}`}>
    <div className={styles.eraBandBar}>
      {ERA_BAND.map((name, index) => <span key={name} className={styles.eraBandSegment}
        data-state={index < partIndex ? "past" : index === partIndex ? (dated ? "here" : "wide") : undefined} />)}
      {dated && <span className={styles.eraBandDot} style={{ left: `${at}%` }} />}
    </div>
    <div className={styles.eraBandLabels} aria-hidden="true">
      {ERA_BAND_SHORT.map((name, index) => <span key={name} data-here={index === partIndex ? "true" : undefined}>{name}</span>)}
    </div>
  </div>;
}
