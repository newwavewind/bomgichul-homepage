"use client";

import { useReadingLens } from "./useReadingLens";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ExamTrackMaterial } from "@/lib/exam-track/types";

type Material = ExamTrackMaterial & { figureFirst?: boolean };

const MIN_SCALE = 1;
const MAX_SCALE = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function ZoomIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={className}>
      <circle cx="11" cy="11" r="7" />
      <path strokeLinecap="round" d="M20 20l-3.5-3.5M11 8v6M8 11h6" />
    </svg>
  );
}

function ZoomOverlay({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [scale, setScale] = useState(MIN_SCALE);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const lastTap = useRef(0);

  const boundPosition = useCallback((pan: { x: number; y: number }, zoom: number) => {
    if (zoom <= MIN_SCALE || !stage.current || !image.current) return { x: 0, y: 0 };
    const maxX = Math.max(0, (image.current.offsetWidth * zoom - stage.current.clientWidth) / 2);
    const maxY = Math.max(0, (image.current.offsetHeight * zoom - stage.current.clientHeight) / 2);
    return { x: clamp(pan.x, -maxX, maxX), y: clamp(pan.y, -maxY, maxY) };
  }, []);

  const changeScale = useCallback((next: number) => {
    const value = clamp(next, MIN_SCALE, MAX_SCALE);
    setScale(value);
    setPosition((pan) => boundPosition(pan, value));
  }, [boundPosition]);

  useEffect(() => {
    closeButton.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    const surface = stage.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "+" || event.key === "=") changeScale(scale + 0.5);
      if (event.key === "-") changeScale(scale - 0.5);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      changeScale(scale + (event.deltaY < 0 ? 0.4 : -0.4));
    };
    const onResize = () => setPosition((pan) => boundPosition(pan, scale));
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    surface?.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      surface?.removeEventListener("wheel", onWheel);
    };
  }, [boundPosition, changeScale, onClose, scale]);

  const touchDistance = (touches: React.TouchList) =>
    Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

  return createPortal(
    <div className="fixed inset-0 z-[200] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label={`${alt} 크게 보기`}>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-mist bg-white px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <span className="font-display text-[13px] font-bold tabular-nums text-carbon">{Math.round(scale * 100)}%</span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => changeScale(scale - 0.5)} disabled={scale <= MIN_SCALE} aria-label="축소" className="h-9 min-w-9 rounded-lg border border-mist bg-white px-2 font-bold disabled:opacity-40">−</button>
          <button type="button" onClick={() => changeScale(scale + 0.5)} disabled={scale >= MAX_SCALE} aria-label="확대" className="h-9 min-w-9 rounded-lg border border-mist bg-white px-2 font-bold disabled:opacity-40">+</button>
          <button type="button" onClick={() => changeScale(MIN_SCALE)} disabled={scale === MIN_SCALE} aria-label="원래 크기" className="h-9 rounded-lg border border-mist bg-white px-3 font-display text-[12px] font-bold disabled:opacity-40">원래대로</button>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="닫기" className="h-9 min-w-9 rounded-lg border border-mist bg-white px-2 font-bold">✕</button>
        </div>
      </div>
      <div
        ref={stage}
        className="flex min-h-0 min-w-0 flex-1 touch-none items-center justify-center overflow-hidden bg-snow p-2"
        onDoubleClick={() => changeScale(scale > MIN_SCALE ? MIN_SCALE : 2.5)}
        onMouseDown={(event) => {
          if (scale > MIN_SCALE) drag.current = { x: event.clientX - position.x, y: event.clientY - position.y };
        }}
        onMouseMove={(event) => {
          if (drag.current) setPosition(boundPosition({ x: event.clientX - drag.current.x, y: event.clientY - drag.current.y }, scale));
        }}
        onMouseUp={() => { drag.current = null; }}
        onMouseLeave={() => { drag.current = null; }}
        onTouchStart={(event) => {
          if (event.touches.length === 2) {
            pinch.current = { distance: touchDistance(event.touches), scale };
            drag.current = null;
          } else if (event.touches.length === 1) {
            if (lastTap.current && event.timeStamp - lastTap.current < 300) {
              lastTap.current = 0;
              changeScale(scale > MIN_SCALE ? MIN_SCALE : 2.5);
              return;
            }
            lastTap.current = event.timeStamp;
            if (scale > MIN_SCALE) {
              drag.current = { x: event.touches[0].clientX - position.x, y: event.touches[0].clientY - position.y };
            }
          }
        }}
        onTouchMove={(event) => {
          if (event.touches.length === 2 && pinch.current) {
            changeScale(pinch.current.scale * (touchDistance(event.touches) / pinch.current.distance));
          } else if (event.touches.length === 1 && drag.current) {
            setPosition(boundPosition({ x: event.touches[0].clientX - drag.current.x, y: event.touches[0].clientY - drag.current.y }, scale));
          }
        }}
        onTouchEnd={() => { pinch.current = null; drag.current = null; }}
        onTouchCancel={() => { pinch.current = null; drag.current = null; }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={image} src={src} alt={alt} draggable={false} className="h-auto max-h-full w-auto max-w-full select-none bg-white object-contain transition-transform duration-75" style={{ transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`, cursor: scale > MIN_SCALE ? "grab" : "zoom-in" }} />
      </div>
      <p className="shrink-0 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center font-display text-[11px] text-smoke">두 손가락으로 벌리거나 두 번 누르면 커집니다 · 끌어서 이동</p>
    </div>,
    document.body,
  );
}

/**
 * 문항에 딸린 자료 그림 — 사료·지도·안내문·도표.
 *
 * 한국사는 「밑줄 그은 (가) 시대」처럼 자료를 봐야만 풀리는 문항이 대부분이고,
 * 영어 생활영어에도 안내문 그림이 붙는다. 그림이 빠지면 문항이 성립하지
 * 않는다.
 *
 * 예전에는 한국사 전용 화면 안에만 있었다. 그 화면을 걷어내면서 그림도 함께
 * 사라지는 일이 있었으므로, 이제는 문항 화면이 공통으로 그린다.
 */
export function ExamMaterialFigure({
  material,
  questionNo,
  expandable = true,
  transcript,
  bare = false,
}: {
  material?: Material;
  questionNo: number;
  expandable?: boolean;
  /** 매일 10문제: 시험지 지문 그림도 겉 상자(테두리) 없이 본문 열을 꽉 채운다(12-10 사용자) */
  bare?: boolean;
  /** 그림이 담은 지문을 글로 옮긴 것(passageText) — 화면 읽기·검색이 지문을 읽도록 숨은 글로 함께 둔다 */
  transcript?: string;
}) {
  const [open, setOpen] = useState(false);
  const lens = useReadingLens(material?.image);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }, []);
  if (!material?.image) return null;
  const original = material.originalPaper;
  const alt = `${questionNo}번 ${original ? "원본 시험지 자료" : material.displayWidth ? "지문(시험지 그림)" : "문항 자료"}`;
  // 그림을 글로 옮긴 설명이 있으면(감정평가사 그래프·도해) 그것을 대체 글로 — 화면 읽기·검색이 그림 내용을 안다
  const imageAlt = material.alt ? `${alt} — ${material.alt}` : alt;
  // 시험지 지문 그림(공무원 영어): 이미 알맞은 크기로 만든 webp 라 다시 줄이지 않고, 칸 폭에 맞추되 시험지 글자가
  // 본문 글 크기쯤 되는 폭(displayWidth)에서 멈춘다. 긴 지문도 잘리거나 작아지지 않게 높이 제한을 두지 않는다.
  const passagePaper = Boolean(material.displayWidth);
  // 문항 자료 그림은 겉 상자 없이 본문 폭을 꽉 채운다(12-10 사용자). 작은 그림(폭 480px 미만)은 늘려 흐려지지 않게 제 크기로,
  // 세로로 아주 긴 그림(높이가 폭의 1.8배 넘음)만 높이 1400px 에서 멈춘다.
  const small = Boolean(material.width && material.width < 480);
  const tall = Boolean(material.width && material.height && material.height / material.width > 1.8);
  const figure = <Image draggable={false} src={material.image} alt={imageAlt} width={material.width ?? 1200} height={material.height ?? 900}
    unoptimized={original || passagePaper}
    className={original || passagePaper ? "block h-auto w-full"
      : small ? "mx-auto block h-auto max-w-full bg-[#fff]" : tall ? "mx-auto block h-auto max-h-[1400px] w-auto max-w-full bg-[#fff]" : "block h-auto w-full bg-[#fff]"}
    style={small && !original && !passagePaper ? { width: material.width } : undefined}
    sizes="(max-width: 960px) 100vw, 960px" priority={expandable && questionNo <= 2} />;
  const spoken = material.passageTextIsTranscript ? transcript?.trim() : "";
  return (
    <>
      <figure
        className={original ? undefined : passagePaper && !bare ? "mx-auto mb-6 w-full overflow-hidden rounded-[var(--radius-cards)] border border-mist bg-white" : passagePaper ? "mb-6 w-full" : "mb-6"}
        style={passagePaper && !bare ? { maxWidth: material.displayWidth } : undefined}
        data-exam-passage-image={passagePaper ? "" : undefined}
      >
        {expandable ? <button ref={trigger} type="button" {...lens.handlers} onClick={e => { if (!e.detail || !lens.ignoreClick.current) setOpen(true); lens.ignoreClick.current = false; }} aria-label={`${alt} 크게 보기`} className={original ? "group block w-full cursor-zoom-in rounded-sm focus-visible:outline-2 focus-visible:outline-carbon" : "group relative block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-carbon"}>
          {figure}
          {/* 지문 그림은 마지막 줄 글자를 가리지 않게 「크게」를 그림 아래에 둔다 */}
          <span className={(original || passagePaper ? "ml-auto mt-1.5 flex w-fit " : "absolute bottom-2 right-2 inline-flex ") + "items-center gap-1 rounded-full border border-mist bg-white/95 px-2 py-1 font-display text-[11px] font-bold text-smoke shadow-sm transition group-hover:border-carbon group-hover:text-carbon"} aria-hidden>
            {!material.pdf && <ZoomIcon className="h-3.5 w-3.5" />} 크게
          </span>
        </button> : figure}
        {material.pdf ? <a className="block w-fit text-xs font-medium text-smoke underline" target="_blank" rel="noopener" href={material.pdf}>원본 PDF 열기</a> : null}
        {spoken ? <figcaption className="sr-only">{spoken}</figcaption> : null}
      </figure>
      {lens.overlay}
      {open ? <ZoomOverlay src={material.image} alt={alt} onClose={close} /> : null}
    </>
  );
}
