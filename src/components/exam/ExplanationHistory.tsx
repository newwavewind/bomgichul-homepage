"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { renderWithMath } from "@/components/exam/MathText";
import { loadExplanationHistory, type ExplanationVersion } from "@/lib/explanation-history";
import { plainStudyText } from "@/lib/study-text";
import "./explanation-history.css";

/**
 * 「해설 기록」 표식 — 고친 적이 있는 선지 해설에만 단다(version 은 문항 데이터의 explanationVersion).
 * 기록은 창을 열 때 받아 온다. 선지 단추 안에는 넣지 않는다(단추 속 단추가 된다).
 */
export function ExplanationHistory({ examId, itemKey, label, version }: {
  examId?: string;
  itemKey: string;
  /** 창 제목 위에 적을 선지 이름 — 「선지 ①」 */
  label: string;
  version?: number;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const dismiss = useCallback(() => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }, []);
  if (!examId || !version || version < 2) return null;
  return (
    <>
      <button ref={trigger} type="button" className="expl-history-trigger" aria-haspopup="dialog"
        aria-label={`${label} 해설 기록 V${version} 보기`} onClick={() => setOpen(true)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10a9 9 0 1 1 2 8M3 5v5h5M12 7v5l3 2" />
        </svg>
        해설 기록 <span>V{version}</span>
      </button>
      {open ? <HistoryDialog examId={examId} itemKey={itemKey} label={label} onDismiss={dismiss} /> : null}
    </>
  );
}

function HistoryDialog({ examId, itemKey, label, onDismiss }: {
  examId: string;
  itemKey: string;
  label: string;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [versions, setVersions] = useState<ExplanationVersion[] | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  useEffect(() => {
    let alive = true;
    loadExplanationHistory(examId, itemKey).then(
      (list) => { if (alive) setVersions(list.length ? list : "error"); },
      () => { if (alive) setVersions("error"); },
    );
    return () => { alive = false; };
  }, [examId, itemKey, attempt]);

  return createPortal(
    <dialog ref={dialog} className="expl-history" aria-labelledby={title}
      // 개발 모드는 효과를 두 번 돌려 닫힘 알림이 늦게 온다 — 정말 닫혔을 때만 치운다
      onClose={() => { if (!dialog.current?.open) onDismiss(); }}
      // 문항 화면의 단축키(번호·방향키·Esc)가 창 안의 키를 가져가지 않게 한다
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === dialog.current) dialog.current.close();
      }}>
      <header className="expl-history-head">
        <div>
          <p>{label}</p>
          <h2 id={title}>해설 기록</h2>
        </div>
        <button type="button" onClick={() => dialog.current?.close()}>닫기</button>
      </header>
      <div className="expl-history-body" tabIndex={0} role="region" aria-label="해설 기록 내용">
        {versions === "loading" ? <p role="status">기록을 불러오는 중이에요.</p>
          : versions === "error" ? (
            <div role="alert">
              <p>기록을 불러오지 못했어요.</p>
              <button type="button" className="expl-history-retry" onClick={() => { setVersions("loading"); setAttempt((n) => n + 1); }}>다시 불러오기</button>
            </div>
          ) : (
            <ol className="expl-history-list">
              {versions.map((entry, index) => <VersionCard key={entry.v} entry={entry} current={index === 0} />)}
            </ol>
          )}
        <TrustNote />
      </div>
    </dialog>,
    document.body,
  );
}

function VersionCard({ entry, current }: { entry: ExplanationVersion; current: boolean }) {
  return (
    <li>
      <h3>
        <strong>V{entry.v}</strong>
        <span>{entry.kind ?? "처음 기록한 해설"}</span>
        {current ? <em>지금 해설</em> : null}
      </h3>
      {/* 장부의 시각은 늘 한국 시간이라 그대로 잘라 쓴다 */}
      <time dateTime={entry.at}>{entry.at.slice(0, 10).replaceAll("-", ". ")} · {entry.at.slice(11, 16)}</time>
      <p className="expl-history-text">{renderWithMath(plainStudyText(entry.text))}</p>
      {entry.reason || entry.basis ? (
        <dl>
          {entry.reason ? <div><dt>고친 까닭</dt><dd>{renderWithMath(plainStudyText(entry.reason))}</dd></div> : null}
          {entry.basis ? (
            <div>
              <dt>근거</dt>
              <dd>
                {/^https?:\/\//.test(entry.url ?? "") ? (
                  <a href={entry.url} target="_blank" rel="noopener noreferrer">
                    {entry.basis} <span aria-hidden="true">↗</span><span className="sr-only">(새 창)</span>
                  </a>
                ) : entry.basis}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </li>
  );
}

function TrustNote() {
  return (
    <section className="expl-history-trust" aria-label="왜 믿을 수 있나요?">
      <h3>왜 믿을 수 있나요?</h3>
      <p>봄기출은 해설을 고쳐도 옛 글을 지우지 않습니다. 새 해설을 이전 해설 위에 쌓아, 기록을 시작한 V1부터 지금 읽는 해설까지 언제 어떻게 달라졌는지 볼 수 있습니다.</p>
      <h4>고친 까닭과 근거를 함께 적습니다</h4>
      <p>옛 글이 어떤 오해를 부르는지, 무엇을 보고 바로잡았는지 남깁니다. 근거에 링크가 있으면 눌러서 직접 확인할 수 있습니다.</p>
      <h4>지금 해설과 기록이 같은지 검사합니다</h4>
      <p>화면에 나오는 해설이 기록의 마지막 글과 다르면 검사에서 걸립니다.</p>
      <p>한 번도 틀리지 않는 해설이라고 말하지 않겠습니다. 틀린 곳을 찾으면 고치고, 고친 흔적도 숨기지 않겠습니다.</p>
      <small>V1은 해설을 처음 기록한 때의 글입니다. 날짜와 시각은 한국 시간입니다.</small>
    </section>
  );
}
