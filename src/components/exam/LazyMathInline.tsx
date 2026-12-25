"use client";

import { useEffect, useState } from "react";
import { mathToPlain, mathToSpeech, prepareTex } from "@/lib/math-text";
import "./math-inline.css";

const htmlCache = new Map<string, string | null>();
let katexLoader: Promise<typeof import("katex")["default"]> | null = null;

function loadKatex() {
  katexLoader ??= Promise.all([
    import("katex"),
    import("katex/dist/katex.min.css"),
  ])
    .then(([mod]) => mod.default)
    .catch((err) => {
      katexLoader = null;
      throw err;
    });
  return katexLoader;
}

/**
 * 수식(`$…$`)이 실제로 들어 있는 문항에서만 KaTeX JS(272KB)·CSS(24KB)를 동적 로드한다.
 * 한국사·국어·영어·법과목처럼 수식이 없는 대다수 페이지에는 KaTeX가 전혀 내려가지 않는다.
 */
export function LazyMathInline({ tex }: { tex: string }) {
  const cached = htmlCache.get(tex);
  const [html, setHtml] = useState<string | null>(cached ?? null);

  useEffect(() => {
    if (htmlCache.has(tex)) return;
    let alive = true;
    void loadKatex()
      .then((katex) => {
        let rendered: string | null = null;
        try {
          rendered = katex.renderToString(`\\displaystyle ${prepareTex(tex)}`, {
            throwOnError: true,
            strict: "ignore",
            output: "html",
            trust: false,
          });
        } catch {
          rendered = null;
        }
        htmlCache.set(tex, rendered);
        if (alive && rendered) setHtml(rendered);
      })
      .catch(() => {
        // 네트워크 일시 오류 시 실패를 캐시하지 않아 다음 렌더링에서 재시도할 수 있게 한다.
      });
    return () => {
      alive = false;
    };
  }, [tex]);

  if (!html) {
    return (
      <span className="mx-inline mx-inline--plain">
        <span aria-hidden="true">{mathToPlain(tex)}</span>
        <span className="mx-sr">{mathToSpeech(tex)}</span>
      </span>
    );
  }
  return (
    <span className="mx-inline">
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <span className="mx-sr">{mathToSpeech(tex)}</span>
    </span>
  );
}
