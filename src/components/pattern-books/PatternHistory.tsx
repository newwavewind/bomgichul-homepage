"use client";

// 한국사 패턴 기본서 카드에만 쓰는 것 — 앱 사료 한국사 1.3.20 과 같은 동작(12-10 사용자 「앱처럼」).
//  · 출제 줄 회차를 누르면 그 문항을 카드 안에서 바로 푼다(선지를 고르면 맞고 틀림·정답·해설)
//  · 「기출 보기」 줄마다 그 자리에서 문항 펼쳐 풀기
//  · 관련 사료 그림 카드(누르면 큰 그림·설명·출처, 「사료 보기」로 사료 도서관의 그 사료)
import Link from "next/link";
import { Fragment, useRef, useState } from "react";
import type { PatternExamReference, PatternSaryo } from "@/lib/pattern-books/types";
import { PatternImageZoom } from "./PatternBookControls";
import styles from "./pattern-book.module.css";

const choiceMarkers = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];
const roundOf = (label: string) => label.match(/제\d+회/u)?.[0] ?? label.replace(/\s+\d+\s*번.*$/u, "");
const hasQuestion = (reference: PatternExamReference) => Boolean(reference.choices?.length && reference.answer);

function InlineQuestion({ reference, onClose }: { reference: PatternExamReference; onClose?: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answer = Number(reference.answer) - 1;
  const number = reference.label.match(/(\d+)\s*번/u)?.[1];
  const mark = (index: number) => choiceMarkers[index] ?? `${index + 1}.`;
  return <div className={styles.inlineQuestion}>
    {reference.stem && <p className={styles.inlineStem}>{number && !/^\s*\d+[.)]/u.test(reference.stem) && `${number}. `}{reference.stem}</p>}
    {reference.material && <p className={styles.materialText}>{reference.material}</p>}
    {reference.images?.map(({ src, alt }, index) => <figure className={styles.examImage} key={`${src}-${index}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Preserve the direct entitlement-checked asset URL. */}
      <img src={src} alt={alt || `${reference.label} 자료`} loading="lazy" />
      <figcaption><span>자료</span><PatternImageZoom src={src} alt={alt || `${reference.label} 자료`} /></figcaption>
    </figure>)}
    <ol className={styles.inlineChoices} aria-label="선택지">
      {reference.choices?.map((choice, index) => {
        const state = picked == null ? undefined : index === answer ? "right" : index === picked ? "wrong" : "dim";
        return <li key={index}>
          <button type="button" className={styles.inlineChoice} data-state={state} disabled={picked != null}
            aria-pressed={picked === index} onClick={() => setPicked(index)}>
            {/^\s*[①②③④⑤⑥⑦⑧⑨⑩]/u.test(choice) ? choice : <><span>{mark(index)}</span>{choice}</>}
          </button>
        </li>;
      })}
    </ol>
    {picked != null && <div className={styles.inlineAnswer} role="status">
      <p data-result={picked === answer ? "right" : "wrong"}>{picked === answer ? "맞았어요" : `틀렸어요 · 정답 ${mark(answer)}`}</p>
      {reference.explanation && <p>{reference.explanation}</p>}
      <button type="button" className={styles.inlineAgain} onClick={() => setPicked(null)}>다시 풀기</button>
    </div>}
    {(reference.href || onClose) && <div className={styles.inlineFoot}>
      {reference.href && <Link href={reference.href} prefetch={false}>기출 화면에서 보기 <span aria-hidden="true">›</span></Link>}
      {onClose && <button type="button" onClick={onClose}>닫기</button>}
    </div>}
  </div>;
}

/** 출제 줄 — 「출제 3문항 · 제78회 · 제68회 · 제75회」. 한 회차에 두 문항이면 번호까지 */
export function PatternRoundLine({ count, references }: { count: number; references: PatternExamReference[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const rounds = new Map<string, number>();
  for (const reference of references) rounds.set(roundOf(reference.label), (rounds.get(roundOf(reference.label)) ?? 0) + 1);
  const opened = references.find(reference => reference.id === open);
  return <>
    <p className={styles.occurrence}>
      출제 <b>{count}문항</b>
      {references.map(reference => {
        const round = roundOf(reference.label);
        const label = (rounds.get(round) ?? 0) > 1 ? reference.label : round;
        return <Fragment key={reference.id}>
          <span aria-hidden="true"> · </span>
          {hasQuestion(reference) ? <button type="button" className={styles.round} aria-expanded={open === reference.id}
            aria-label={`${reference.label} 풀기`} onClick={() => setOpen(current => current === reference.id ? null : reference.id)}>
            {label}
          </button> : <span>{label}</span>}
        </Fragment>;
      })}
    </p>
    {opened && <InlineQuestion key={opened.id} reference={opened} onClose={() => setOpen(null)} />}
  </>;
}

function ReferenceRow({ reference }: { reference: PatternExamReference }) {
  const [open, setOpen] = useState(false);
  if (!hasQuestion(reference)) return <li className={styles.questionPlaceholder}>
    <strong>{reference.label}</strong>{reference.proOnly && <small>잠김</small>}
    {reference.href && <Link className={styles.sourceLink} href={reference.href} prefetch={false}>기출에서 보기</Link>}
  </li>;
  return <li className={styles.questionRow}>
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <strong>{reference.label}</strong><span aria-hidden="true">{open ? "▴" : "▾"}</span>
    </button>
    {open && <InlineQuestion reference={reference} />}
  </li>;
}

/** 「기출 보기 N」 — 줄을 누르면 그 자리에서 문항을 펼쳐 푼다 */
export function PatternQuestionList({ references }: { references: PatternExamReference[] }) {
  const [open, setOpen] = useState(false);
  if (!references.length) return null;
  return <div className={styles.questionList}>
    <button type="button" className={styles.questionListToggle} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      기출 보기 <b>{references.length}</b> <span aria-hidden="true">{open ? "▴" : "▾"}</span>
    </button>
    {open && <ul>{references.map(reference => <ReferenceRow key={reference.id} reference={reference} />)}</ul>}
  </div>;
}

/** 사료 그림 카드 — 누르면 앱 사료 확대 화면처럼 큰 그림 · 제목 · 설명 · 출처, 「사료 보기」는 사료 도서관의 그 사료 */
function SaryoCard({ item }: { item: PatternSaryo }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={styles.saryoCard} onClick={() => dialog.current?.showModal()} aria-label={`${item.title} 그림 크게 보기`}>
      <span className={styles.saryoImage}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Same public R2 image as the app; no Worker round trip. */}
        <img src={item.src} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
      <span className={styles.saryoTitle}>{item.title}</span>
    </button>
    <dialog ref={dialog} className={`${styles.imageDialog} ${styles.saryoDialog}`} aria-label={item.alt || "그림 크게 보기"}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <form method="dialog"><button type="submit" aria-label="확대 닫기">닫기</button></form>
      {/* eslint-disable-next-line @next/next/no-img-element -- Same public R2 image as the app; no Worker round trip. */}
      <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
      <div className={styles.saryoCaption}>
        {item.captionTitle ? <p className={styles.saryoCaptionTitle}>{item.captionTitle}</p> : item.alt ? <p>{item.alt}</p> : null}
        {item.captionBody && <p>{item.captionBody}</p>}
        {item.credit && <p className={styles.saryoCredit}>{item.credit}</p>}
        <Link href={`/history/library?view=sources&id=${encodeURIComponent(item.id)}`} prefetch={false}>사료 보기 <span aria-hidden="true">›</span></Link>
      </div>
    </dialog>
  </>;
}

/** 관련 사료 — 패턴의 근거 기출이 쓰는 사료 그림 셋까지 */
export function PatternSaryoCards({ saryo }: { saryo?: PatternSaryo[] }) {
  if (!saryo?.length) return null;
  return <div className={styles.saryo}>
    <p className={styles.subTitle}>관련 사료</p>
    <div className={styles.saryoRow}>{saryo.map(item => <SaryoCard key={item.id} item={item} />)}</div>
  </div>;
}
