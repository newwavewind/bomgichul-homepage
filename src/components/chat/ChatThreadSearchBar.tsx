"use client";

import { ChatGlyph } from "@/components/chat/ChatUiKit";

export function ChatThreadSearchBar({
  query,
  onChange,
  matchCount,
  activeIndex,
  onPrev,
  onNext,
  onClose,
}: {
  query: string;
  onChange: (value: string) => void;
  matchCount: number;
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <div className="chat-inline-search" role="search" aria-label="대화 내 검색">
      <ChatGlyph name="search" className="h-4 w-4 shrink-0 text-fog" />
      <input
        autoFocus
        type="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="대화 내용 검색…"
        className="chat-bare-input min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (e.shiftKey) onPrev();
            else onNext();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }}
      />
      {query.trim() ? (
        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-fog">
          {matchCount > 0 ? `${activeIndex + 1} / ${matchCount}` : "0건"}
        </span>
      ) : null}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          disabled={matchCount === 0}
          onClick={onPrev}
          aria-label="이전 검색 결과"
          className="chat-focus flex h-7 w-7 items-center justify-center rounded-full text-smoke hover:bg-[var(--chat-surface-soft)] disabled:opacity-35"
        >
          <ChatGlyph name="send" className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={matchCount === 0}
          onClick={onNext}
          aria-label="다음 검색 결과"
          className="chat-focus flex h-7 w-7 items-center justify-center rounded-full text-smoke hover:bg-[var(--chat-surface-soft)] disabled:opacity-35"
        >
          <ChatGlyph name="arrowDown" className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="검색 닫기"
          className="chat-focus flex h-7 w-7 items-center justify-center rounded-full text-smoke hover:bg-[var(--chat-surface-soft)]"
        >
          <ChatGlyph name="close" className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
