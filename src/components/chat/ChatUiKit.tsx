"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type ChatGlyphName =
  | "message"
  | "friends"
  | "study"
  | "community"
  | "close"
  | "spark"
  | "back"
  | "more"
  | "search"
  | "pin"
  | "send"
  | "plus"
  | "stop"
  | "check"
  | "bell"
  | "image"
  | "mic"
  | "book"
  | "alert"
  | "note"
  | "live"
  | "timer"
  | "poll"
  | "trophy"
  | "hash"
  | "arrowRight"
  | "userPlus"
  | "mute"
  | "archive"
  | "reply"
  | "bookmark"
  | "expand"
  | "collapse"
  | "arrowDown"
  | "download"
  | "smile"
  | "fullscreen"
  | "info"
  | "clock"
  | "copy"
  | "checkSquare"
  | "volume"
  | "volumeOff"
  | "externalLink"
  | "forward";

export function ChatGlyph({
  name,
  className,
}: {
  name: ChatGlyphName;
  className?: string;
}) {
  const paths: Record<ChatGlyphName, ReactNode> = {
    message: (
      <>
        <path d="M16.5 9.5a6.5 6.5 0 0 1-6.5 6.5H6.5L3 18v-5.2A6.5 6.5 0 1 1 16.5 9.5Z" />
        <path d="M7 8.3h6M7 11.2h4" />
      </>
    ),
    friends: (
      <>
        <circle cx="7.5" cy="6.5" r="2.5" />
        <path d="M2.5 16v-1a5 5 0 0 1 10 0v1M13 4.3a2.5 2.5 0 0 1 0 4.4M14.5 11a4.5 4.5 0 0 1 3 4.3V16" />
      </>
    ),
    study: (
      <>
        <path d="M10 5.5C7.8 3.8 5.4 3.4 2.5 4v11c2.9-.6 5.3-.2 7.5 1.5 2.2-1.7 4.6-2.1 7.5-1.5V4c-2.9-.6-5.3-.2-7.5 1.5ZM10 5.5v11" />
        <path d="m5 7.2 2.5.7M12.5 7.9 15 7.2" />
      </>
    ),
    community: (
      <>
        <circle cx="10" cy="5.5" r="2.5" />
        <circle cx="5" cy="13.5" r="2.5" />
        <circle cx="15" cy="13.5" r="2.5" />
        <path d="m8.7 7.7-2.4 3.6m5-3.6 2.4 3.6M7.5 13.5h5" />
      </>
    ),
    close: <path d="m5.5 5.5 9 9m0-9-9 9" />,
    spark: (
      <>
        <path d="m10 2.5 1.9 5.3 5.3 1.9-5.3 1.9-1.9 5.3-1.9-5.3-5.3-1.9 5.3-1.9L10 2.5Z" />
        <path d="M15.8 2.8v2.6m-1.3-1.3h2.6" />
      </>
    ),
    back: <path d="m12.2 4.5-5.5 5.5 5.5 5.5" />,
    search: (
      <>
        <circle cx="9" cy="9" r="5.5" />
        <path d="m13.2 13.2 3.8 3.8" />
      </>
    ),
    more: (
      <>
        <circle cx="4.5" cy="10" r="1" fill="currentColor" stroke="none" />
        <circle cx="10" cy="10" r="1" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="10" r="1" fill="currentColor" stroke="none" />
      </>
    ),
    pin: (
      <>
        <path d="M12.5 3.5 16.5 7.5 14 10l-1.2 2.8-5.6-5.6L10 6l2.5-2.5Z" />
        <path d="M8.5 11.5 4 16" />
      </>
    ),
    send: (
      <>
        <path d="M10 15.5V4.5" />
        <path d="M5.5 9 10 4.5 14.5 9" />
      </>
    ),
    plus: <path d="M10 4.5v11M4.5 10h11" />,
    stop: <rect x="6" y="6" width="8" height="8" rx="1.8" fill="currentColor" stroke="none" />,
    check: <path d="m4.5 10.5 3.6 3.5 7.4-8" />,
    bell: (
      <>
        <path d="M5.5 8.5a4.5 4.5 0 0 1 9 0c0 3.2 1.5 4.5 1.5 4.5H4s1.5-1.3 1.5-4.5Z" />
        <path d="M8.4 15.5a1.8 1.8 0 0 0 3.2 0" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="4" width="14" height="12" rx="2.5" />
        <circle cx="7.5" cy="8" r="1.2" />
        <path d="m4.5 14.2 3.7-3.4 2.6 2.3 2.2-1.9 2.5 2.6" />
      </>
    ),
    mic: (
      <>
        <rect x="7.5" y="3" width="5" height="8.5" rx="2.5" />
        <path d="M5 10a5 5 0 0 0 10 0M10 15v2.5M7.5 17.5h5" />
      </>
    ),
    book: (
      <>
        <path d="M4.5 4.2A1.7 1.7 0 0 1 6.2 2.5H15.5v13H6.2a1.7 1.7 0 0 0-1.7 1.7V4.2Z" />
        <path d="M4.5 15.5a1.7 1.7 0 0 1 1.7-1.7h9.3" />
        <path d="M8 6.5h4.5M8 9.2h3.5" />
      </>
    ),
    alert: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6.5v4.2M10 13.5h.01" />
      </>
    ),
    note: (
      <>
        <rect x="4" y="3" width="12" height="14" rx="2.2" />
        <path d="M7.2 7h5.6M7.2 10h5.6M7.2 13h3.6" />
      </>
    ),
    live: (
      <>
        <circle cx="10" cy="10" r="2.2" fill="currentColor" stroke="none" />
        <path d="M6.4 6.4a5.1 5.1 0 0 0 0 7.2M13.6 6.4a5.1 5.1 0 0 1 0 7.2" />
        <path d="M4 4a8.5 8.5 0 0 0 0 12M16 4a8.5 8.5 0 0 1 0 12" />
      </>
    ),
    timer: (
      <>
        <circle cx="10" cy="11" r="6" />
        <path d="M10 8v3.2l2.1 1.3M8 2.8h4" />
      </>
    ),
    poll: (
      <>
        <path d="M4 15.5V9.5M10 15.5V4.5M16 15.5V7.5" strokeWidth="2.1" />
      </>
    ),
    trophy: (
      <>
        <path d="M6 3.5h8v4a4 4 0 0 1-8 0v-4Z" />
        <path d="M6 5H4a1.5 1.5 0 0 0 0 3h2M14 5h2a1.5 1.5 0 0 1 0 3h-2" />
        <path d="M10 11.5V15M7 16.5h6" />
      </>
    ),
    hash: <path d="M8 3.5 6.5 16.5M13.5 3.5 12 16.5M3.5 7.5h13M3 12.5h13" />,
    arrowRight: <path d="M5 10h10M11 6l4 4-4 4" />,
    userPlus: (
      <>
        <circle cx="8" cy="6.8" r="2.6" />
        <path d="M3 16v-.8a4.8 4.8 0 0 1 9.6 0v.8M15.2 7.2v4.6M12.9 9.5h4.6" />
      </>
    ),
    mute: (
      <>
        <path d="M5.5 8.5a4.5 4.5 0 0 1 8.6-1.8M14.5 12c.4.6 1 1 1 1H4s1.5-1.3 1.5-4.5" />
        <path d="m3.5 3.5 13 13" />
      </>
    ),
    archive: (
      <>
        <rect x="3" y="4" width="14" height="3.5" rx="1.2" />
        <path d="M4.5 7.5v7a1.8 1.8 0 0 0 1.8 1.8h7.4a1.8 1.8 0 0 0 1.8-1.8v-7M8.2 11h3.6" />
      </>
    ),
    reply: (
      <>
        <path d="M8.5 6 4 10l4.5 4" />
        <path d="M4.5 10H12a4 4 0 0 1 4 4v1" />
      </>
    ),
    bookmark: <path d="M5.5 3.5h9v13.5L10 13.8 5.5 17V3.5Z" />,
    expand: (
      <>
        <rect x="3" y="4" width="14" height="12" rx="2.2" />
        <path d="M8.5 4v12" />
      </>
    ),
    collapse: (
      <>
        <rect x="3" y="4" width="14" height="12" rx="2.2" />
        <path d="M11.5 10H6.5m2-2-2 2 2 2" />
      </>
    ),
    arrowDown: (
      <>
        <path d="M10 4.5v11" />
        <path d="m5.5 11 4.5 4.5 4.5-4.5" />
      </>
    ),
    download: (
      <>
        <path d="M10 3.5v9m0 0-3.5-3.5M10 12.5l3.5-3.5" />
        <path d="M4 15.5h12" />
      </>
    ),
    smile: (
      <>
        <circle cx="10" cy="10" r="7" />
        <circle cx="7.5" cy="8.5" r=".7" fill="currentColor" stroke="none" />
        <circle cx="12.5" cy="8.5" r=".7" fill="currentColor" stroke="none" />
        <path d="M7.2 12.2a3.4 3.4 0 0 0 5.6 0" />
      </>
    ),
    fullscreen: (
      <>
        <path d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" />
      </>
    ),
    info: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 9v4.5M10 6.5h.01" />
      </>
    ),
    clock: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6.5V10l2.5 1.8" />
      </>
    ),
    copy: (
      <>
        <rect x="7" y="7" width="9" height="9" rx="2" />
        <path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" />
      </>
    ),
    checkSquare: (
      <>
        <rect x="3.5" y="3.5" width="13" height="13" rx="3" />
        <path d="m7 10 2.2 2.2 4-4.4" />
      </>
    ),
    volume: (
      <>
        <path d="M4 8.2h2.8L10.5 5v10l-3.7-3.2H4V8.2Z" />
        <path d="M13.3 7.5a3.5 3.5 0 0 1 0 5M15.4 5.6a6 6 0 0 1 0 8.8" />
      </>
    ),
    volumeOff: (
      <>
        <path d="M4 8.2h2.8L10.5 5v10l-3.7-3.2H4V8.2Z" />
        <path d="m13 8 4 4m0-4-4 4" />
      </>
    ),
    externalLink: (
      <>
        <path d="M11 4h5v5M16 4l-6.5 6.5" />
        <path d="M14 11.5v3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 4 14.5v-7A1.5 1.5 0 0 1 5.5 6h3" />
      </>
    ),
    forward: (
      <>
        <path d="M11.5 5 16 9.5 11.5 14" />
        <path d="M16 9.5H8.5A4.5 4.5 0 0 0 4 14v1" />
      </>
    ),
  };

  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}

export function BrandChatFab({
  onClick,
  badge,
  ariaLabel = "채팅 열기",
}: {
  onClick: () => void;
  badge?: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="web-chat-launcher chat-focus fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-carbon bg-paper text-2xl shadow-[0_10px_28px_-8px_rgba(29,78,216,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-[0_14px_32px_-8px_rgba(29,78,216,0.38)] active:scale-95"
    >
      💬
      {badge}
    </button>
  );
}

export function ChatBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="뒤로"
      className="chat-icon-button chat-focus"
    >
      <ChatGlyph name="back" />
    </button>
  );
}

export function ChatHeaderAction({
  children,
  onClick,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`chat-header-action chat-focus shrink-0 ${primary ? "is-primary" : ""}`}
    >
      {children}
    </button>
  );
}

export function ChatToast({
  message,
  tone = "info",
  onClose,
}: {
  message: string;
  tone?: "info" | "success" | "error";
  onClose: () => void;
}) {
  useEffect(() => {
    const t = window.setTimeout(onClose, tone === "error" ? 5200 : 3200);
    return () => window.clearTimeout(t);
  }, [message, onClose, tone]);

  const toneClass =
    tone === "error"
      ? "border-rose-300/60 bg-rose-50/95 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/90 dark:text-rose-200"
      : tone === "success"
        ? "border-[var(--chat-accent-ring)] bg-[var(--chat-glass-strong)] text-ink"
        : "border-[var(--chat-border-strong)] bg-[var(--chat-glass-strong)] text-ink";

  return (
    <div
      role="status"
      className={`pointer-events-auto absolute bottom-24 left-4 right-4 z-[90] mx-auto max-w-sm rounded-2xl border px-3.5 py-2.5 text-[13px] shadow-[var(--chat-shadow-popover)] backdrop-blur-xl sm:bottom-5 ${toneClass}`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            tone === "error"
              ? "bg-rose-500/15 text-rose-600"
              : tone === "success"
                ? "bg-[var(--chat-online-soft)] text-[var(--chat-online-text)]"
                : "bg-[var(--chat-accent-soft)] text-[var(--chat-accent)]"
          }`}
        >
          <ChatGlyph name={tone === "error" ? "alert" : tone === "success" ? "check" : "spark"} className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 flex-1 font-display font-medium leading-snug">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="chat-focus flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-fog hover:bg-[var(--chat-surface-soft)] hover:text-ink"
          aria-label="닫기"
        >
          <ChatGlyph name="close" className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ChatSheet({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="chat-sheet-backdrop fixed inset-0 z-[95] flex items-end justify-center p-3 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="닫기"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="chat-sheet relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 id={titleId} className="font-display">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="chat-icon-button chat-focus"
            aria-label="닫기"
          >
            <ChatGlyph name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function OverflowMenu({
  items,
}: {
  items: Array<{ key: string; label: string; icon?: ChatGlyphName; onClick: () => void }>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`chat-icon-button chat-focus ${open ? "is-on" : ""}`}
        aria-expanded={open}
        aria-label="더보기"
      >
        <ChatGlyph name="more" />
      </button>
      {open ? (
        <div className="chat-menu absolute right-0 top-11 z-50 min-w-[184px] p-1.5">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              className="chat-menu-item chat-focus"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              {item.icon ? (
                <ChatGlyph name={item.icon} className="h-4 w-4 shrink-0 text-fog" />
              ) : null}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ChatEmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="chat-empty flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
      <span className="chat-empty-icon" aria-hidden="true">
        <ChatGlyph name="message" />
      </span>
      <h3 className="font-display text-[16px] font-bold tracking-[-0.02em] text-ink">
        {title}
      </h3>
      <p className="mt-1.5 max-w-[250px] font-display text-[13px] leading-relaxed text-smoke">
        {body}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="chat-primary chat-focus mt-5 font-display text-[13px]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ComposerPlusSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (
    mode:
      | "exam"
      | "wrong"
      | "timer"
      | "poll"
      | "mock"
      | "mock-mini"
      | "attach"
      | "note"
      | "live"
      | "voice",
  ) => void;
}) {
  if (!open) return null;
  const items: Array<{
    key:
      | "exam"
      | "wrong"
      | "timer"
      | "poll"
      | "mock"
      | "mock-mini"
      | "attach"
      | "note"
      | "live"
      | "voice";
    label: string;
    desc: string;
    icon: ChatGlyphName;
    tint?: "violet" | "emerald" | "rose" | "amber";
  }> = [
    { key: "attach", label: "사진·파일", desc: "이미지, 문서 첨부", icon: "image" },
    { key: "voice", label: "음성 메시지", desc: "바로 녹음해 전송", icon: "mic", tint: "rose" },
    { key: "exam", label: "기출 카드", desc: "문항·해설 공유", icon: "book" },
    { key: "wrong", label: "오답 공유", desc: "틀린 문제 함께 풀기", icon: "alert", tint: "rose" },
    { key: "note", label: "노트 카드", desc: "긴 정리·해설 기록", icon: "note", tint: "violet" },
    { key: "live", label: "라이브 스터디", desc: "실시간 집중 세션", icon: "live", tint: "emerald" },
    { key: "timer", label: "타이머", desc: "같이 집중 카운트", icon: "timer", tint: "amber" },
    { key: "poll", label: "OX 폴", desc: "빠른 퀴즈·투표", icon: "poll", tint: "violet" },
    { key: "mock", label: "모의고사 초대", desc: "과목 모의고사 같이", icon: "trophy", tint: "amber" },
    { key: "mock-mini", label: "모의 미니", desc: "채팅 안에서 바로 풀기", icon: "spark", tint: "emerald" },
  ];
  return (
    <ChatSheet title="학습 도구 · 보내기" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2.5">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            data-tint={item.tint}
            className="chat-send-option chat-focus"
            onClick={() => {
              onPick(item.key);
              onClose();
            }}
          >
            <span className="chat-send-option__icon" aria-hidden="true">
              <ChatGlyph name={item.icon} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="chat-send-option__title truncate">{item.label}</span>
              <span className="chat-send-option__desc truncate">{item.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </ChatSheet>
  );
}
