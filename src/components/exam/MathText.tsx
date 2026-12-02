import { Fragment, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import "./math-inline.css";
import { hasMath, mathToPlain, mathToSpeech, prepareTex, splitMath } from "@/lib/math-text";

/**
 * 해설 글 속 `$…$` 수식을 시험지처럼 그린다(분수는 위아래, 지수는 위첨자) — 공인중개사 앱 MathInline 과 같은 규칙.
 * katex.renderToString 은 서버·브라우저에서 같은 HTML 을 내므로 서버 렌더 그대로 이어진다.
 * 그리지 못하면 평문(「i/((1+i)ⁿ−1)」)으로 둔다. 화면 읽기는 「12 분의 8」 같은 읽을 말을 듣는다.
 */
const htmlCache = new Map<string, string | null>();
function renderTex(tex: string): string | null {
  if (htmlCache.has(tex)) return htmlCache.get(tex)!;
  let html: string | null = null;
  try {
    html = katex.renderToString(`\\displaystyle ${prepareTex(tex)}`, {
      throwOnError: true,
      strict: "ignore",
      output: "html",
      trust: false,
    });
  } catch {
    html = null;
  }
  htmlCache.set(tex, html);
  return html;
}

export function MathInline({ tex }: { tex: string }) {
  const html = renderTex(tex);
  if (!html) return <span className="mx-inline mx-inline--plain">{mathToPlain(tex)}</span>;
  return (
    <span className="mx-inline">
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <span className="mx-sr">{mathToSpeech(tex)}</span>
    </span>
  );
}

/**
 * 글을 수식·평문 조각으로 나눠, 평문 조각은 `renderPlain` 으로 그린다.
 * 수식이 없으면 `renderPlain(글)` 하나만 돌려준다(기존 화면 그대로).
 */
export function renderWithMath(text: string, renderPlain: (part: string, key: string) => ReactNode = (part) => part, keyPrefix = "mx"): ReactNode {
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
