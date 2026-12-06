"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import styles from "./pattern-book.module.css";

const MaskedPatterns = createContext(false);
const noSubscription = () => () => {};
const resumeKey = (bookKey: string) => `pc-pattern-book:${bookKey}:resume`;
const preferenceEvent = "pc-pattern-book-preference";

function subscribeToPreference(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(preferenceEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(preferenceEvent, callback);
  };
}

function useReaderPreference(bookKey: string, name: string, fallback: string) {
  const key = `pc-pattern-book:${bookKey}:${name}`;
  const [local, setLocal] = useState(fallback);
  const value = useSyncExternalStore(subscribeToPreference, () => {
    try {
      return localStorage.getItem(key) ?? local;
    } catch {
      return local;
    }
  }, () => fallback);

  return [value, (next: string) => {
    setLocal(next);
    try {
      localStorage.setItem(key, next);
      window.dispatchEvent(new Event(preferenceEvent));
    } catch {
      // A browser without storage still supports the current page options.
    }
  }] as const;
}

type ResumeLocation = { href: string; title: string };

export function PatternBookResume({ bookKey, fallback }: { bookKey: string; fallback: ResumeLocation }) {
  const saved = useSyncExternalStore(noSubscription, () => {
    try {
      return localStorage.getItem(resumeKey(bookKey));
    } catch {
      return null;
    }
  }, () => null);
  let location = fallback;
  if (saved) {
    try {
      const candidate = JSON.parse(saved) as Partial<ResumeLocation>;
      const [fallbackPath, editionQuery] = fallback.href.split("?", 2);
      const directory = fallbackPath.replace(/[^/]+$/, "");
      const candidatePath = typeof candidate.href === "string" ? candidate.href.split("?")[0] : "";
      if (candidatePath.startsWith(directory) && candidatePath.startsWith("/") && !candidatePath.startsWith("//")
        && /^[^/\\]+$/u.test(candidatePath.slice(directory.length))
        && typeof candidate.title === "string" && candidate.title) {
        location = { href: editionQuery ? `${candidatePath}?${editionQuery}` : candidatePath, title: candidate.title };
      }
    } catch {
      // A stale saved position leaves the first section available.
    }
  }
  return <Link className={styles.resume} href={location.href} prefetch={false}>
    <span className={styles.resumeLabel}>이어 읽기</span>
    <strong>{location.title}</strong>
    <span aria-hidden="true">›</span>
  </Link>;
}

export function PatternBookPreface({ children }: { children: ReactNode }) {
  return <details className={styles.preface}>
    <summary>머리말 <span aria-hidden="true" /></summary>
    <div className={styles.prefacePaper}>
      {children}
      <button type="button" className={styles.prefaceClose} onClick={event => {
        const disclosure = event.currentTarget.closest("details");
        if (disclosure) {
          disclosure.open = false;
          disclosure.querySelector("summary")?.focus();
        }
      }}>머리말 접기 <span aria-hidden="true">▴</span></button>
    </div>
  </details>;
}

export function PatternBookControls({
  title, bookKey, href, sectionTitle, homeHref, children,
}: ResumeLocation & { bookKey: string; sectionTitle: string; homeHref?: string; children: ReactNode }) {
  const [maskPreference, setMasked] = useReaderPreference(bookKey, "masked", "false");
  const [sizePreference, setSize] = useReaderPreference(bookKey, "size", "0");
  const masked = maskPreference === "true";
  const size = ["-1", "0", "1", "2"].includes(sizePreference) ? Number(sizePreference) : 0;

  useEffect(() => {
    try {
      localStorage.setItem(resumeKey(bookKey), JSON.stringify({ href, title: sectionTitle }));
    } catch {
      // Reading is available when browser storage is disabled.
    }
  }, [bookKey, href, sectionTitle]);

  return <MaskedPatterns.Provider value={masked}>
    <div className={styles.reader} data-text-size={size}>
      <header className={styles.readerHeader}>
        {homeHref && <Link className={styles.back} href={homeHref} prefetch={false} aria-label="기본서 과목 목록"><span aria-hidden="true">‹</span></Link>}
        <h1>{title}</h1>
        <div className={styles.fontSize} role="group" aria-label="글자 크기">
          <button type="button" onClick={() => setSize(String(size - 1))} disabled={size <= -1} aria-label="글자 작게">가</button>
          <button type="button" onClick={() => setSize(String(size + 1))} disabled={size >= 2} aria-label="글자 크게">가</button>
        </div>
        <button className={styles.hideButton} type="button" aria-pressed={masked} onClick={() => setMasked(String(!masked))}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {masked ? <path d="M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.2M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.9 8.9 0 0 0 4.4-1.2" />
              : <><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6Z" /><circle cx="12" cy="12" r="2.5" /></>}
          </svg>
          {masked ? "가림 풀기" : "가리기"}
        </button>
      </header>
      {children}
    </div>
  </MaskedPatterns.Provider>;
}

export function PatternKeyword({ children }: { children: string }) {
  const masked = useContext(MaskedPatterns);
  // Unmasking and masking again starts a new reveal.
  return masked ? <MaskedKeyword>{children}</MaskedKeyword> : <mark className={styles.keyword}>{children}</mark>;
}

function MaskedKeyword({ children }: { children: string }) {
  const [revealed, setRevealed] = useState(false);
  return revealed
    ? <mark className={styles.keyword}>{children}</mark>
    : <button type="button" className={styles.masked} aria-label="가린 핵심어 보기" onClick={() => setRevealed(true)}>
      <span aria-hidden="true">{children}</span>
    </button>;
}

export function PatternImageZoom({ src, alt }: { src: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={styles.zoom} onClick={() => dialog.current?.showModal()}>
      <svg aria-hidden="true" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="7.5" cy="7.5" r="4.5" /><path d="m11 11 4 4M5.5 7.5h4m-2-2v4" />
      </svg>
      돋보기
    </button>
    <dialog ref={dialog} className={styles.imageDialog} aria-label={alt || "기출 자료 확대"}>
      <form method="dialog"><button type="submit" aria-label="확대 닫기">닫기</button></form>
      {/* eslint-disable-next-line @next/next/no-img-element -- The guarded asset URL must go directly to the browser. */}
      <img src={src} alt={alt} loading="lazy" />
    </dialog>
  </>;
}
