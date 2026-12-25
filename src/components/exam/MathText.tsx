import { Fragment, type ReactNode } from "react";
import { hasMath, splitMath } from "@/lib/math-text";
import { LazyMathInline } from "@/components/exam/LazyMathInline";

/**
 * 해설 글 속 `$…$` 수식을 시험지처럼 그린다(분수는 위아래, 지수는 위첨자).
 * 수식이 실제로 있는 문항에서만 KaTeX JS/CSS를 지연 로드한다.
 */
export function MathInline({ tex }: { tex: string }) {
  return <LazyMathInline tex={tex} />;
}

/**
 * 글을 수식·평문 조각으로 나눠, 평문 조각은 `renderPlain` 으로 그린다.
 * 수식이 없으면 `renderPlain(글)` 하나만 돌려준다(기존 화면 그대로).
 */
export function renderWithMath(
  text: string,
  renderPlain: (part: string, key: string) => ReactNode = (part) => part,
  keyPrefix = "mx",
): ReactNode {
  if (!hasMath(text)) return renderPlain(text, keyPrefix);
  return splitMath(text).map((part: { math: boolean; text: string }, i: number) =>
    part.math ? (
      <MathInline key={`${keyPrefix}m${i}`} tex={part.text} />
    ) : (
      <Fragment key={`${keyPrefix}t${i}`}>{renderPlain(part.text, `${keyPrefix}t${i}-`)}</Fragment>
    ),
  );
}

/** 해설 글 한 덩이 — 수식만 그리고 나머지는 글 그대로 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const body = renderWithMath(text);
  return className ? <span className={className}>{body}</span> : <>{body}</>;
}
