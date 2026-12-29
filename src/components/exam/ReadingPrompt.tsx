"use client";

import { useState, type ReactNode } from "react";
import type { ReadingSource } from "@/lib/exam-track/reading";
import { ExamMaterialFigure } from "./ExamMaterialFigure";

/** Only the prompt switches. The live answer, its controls and the explanation stay mounted. */
export function ReadingPrompt({ source, number, heading, transcript, expandable = true, children }: {
  source: ReadingSource;
  number: number;
  heading?: ReactNode;
  transcript?: string;
  expandable?: boolean;
  children?: ReactNode;
}) {
  const [text, setText] = useState(false);
  const [failed, setFailed] = useState(false);
  const showText = Boolean(children && (text || failed));
  return <div className="reading-prompt min-w-0" data-presentation={showText ? "text" : "paper"}>
    {failed && <p role="status" className="my-2 text-sm text-smoke">원문을 불러오지 못했습니다. {children ? "글자로 표시합니다." : ""}</p>}
    {showText && source.ocr && <p role="note" className="my-2 text-sm leading-6 text-smoke">자동 인식한 글이라 틀릴 수 있습니다. 정확한 표기는 원문을 확인하세요.</p>}
    {showText ? children : <>
      {heading}
      <div className="mt-3" onErrorCapture={() => setFailed(true)}>
        {source.pictures.map((image) =>
          <ExamMaterialFigure key={image.image} material={image} transcript={transcript} questionNo={number} expandable={expandable} bare />)}
      </div>
    </>}
    {(children || failed) && <button type="button" className="reading-switch" aria-pressed={showText} onClick={() => {
      setText(!showText);
      setFailed(false);
    }}>{failed ? "원문 다시 열기" : showText ? "PDF 원문 보기" : "글자로 보기"}</button>}
  </div>;
}
