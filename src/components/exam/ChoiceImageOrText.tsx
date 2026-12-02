"use client";

import { useState } from "react";

/**
 * 선지가 그림인 문항(2026 부동산학개론 33번의 수식 선지)의 선지 그림.
 * 그림을 못 불러오면 옮겨 적은 선지 글(평문)을 대신 보인다.
 */
export function ChoiceImageOrText({ src, text, className }: { src: string; text: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const [failedSrc, setFailedSrc] = useState(src);
  if (failedSrc !== src) {
    setFailedSrc(src);
    setFailed(false);
  }
  if (failed) {
    return <span className="font-system text-[length:var(--text-body-sm)] leading-[1.85] text-ink">{text}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 크기가 제각각인 시험지 그림이라 원본 비율을 그대로 둔다
    <img src={src} alt={text} loading="lazy" onError={() => setFailed(true)} className={className} />
  );
}
