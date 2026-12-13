"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="size-[15px]" aria-hidden>
      <path
        d="M10 2.6 12.2 7.2l5 .7-3.6 3.5.9 5.1L10 14.2 5.5 16.5l.9-5.1L2.8 7.9l5-.7L10 2.6Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FavoriteTip({
  id,
  saved,
  scope,
}: {
  id: string;
  saved: boolean;
  scope: "subject" | "exam";
}) {
  const folder = scope === "exam" ? "내 시험" : "내 과목";
  return (
    <div
      id={id}
      role="status"
      className="absolute right-0 top-[calc(100%+8px)] z-20 w-[min(240px,calc(100vw-2.5rem))] rounded-[14px] border border-mist bg-paper px-3.5 py-3 text-left shadow-[0_10px_28px_rgba(15,23,42,0.12)]"
    >
      <p className="font-display text-[13px] font-semibold leading-5 text-ink">
        {saved ? `「${folder}」에 모았습니다` : "즐겨찾기에서 뺐습니다"}
      </p>
      <p className="mt-1 font-display text-[12px] leading-5 text-smoke">
        {scope === "exam"
          ? "별을 누르면 자주 보는 시험만 모아 두고, 위쪽 「내 시험」에서 바로 열 수 있어요."
          : "별을 누르면 자주 보는 과목만 모아 두고, 위쪽 「내 과목」에서 바로 열 수 있어요."}
      </p>
    </div>
  );
}

export function HubFavoriteToggle({
  favorited,
  pending = false,
  disabled = false,
  loginHref,
  label,
  onToggle,
  size = "card",
  scope = "subject",
}: {
  favorited: boolean;
  pending?: boolean;
  disabled?: boolean;
  /** 비로그인이면 링크로 로그인 유도 */
  loginHref?: string | null;
  label: string;
  onToggle?: () => void;
  size?: "card" | "inline";
  scope?: "subject" | "exam";
}) {
  const tipId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<"on" | "off" | null>(null);
  const folder = scope === "exam" ? "내 시험" : "내 과목";

  useEffect(() => {
    if (!tip) return;
    const timer = window.setTimeout(() => setTip(null), 3200);
    return () => window.clearTimeout(timer);
  }, [tip]);

  useEffect(() => {
    if (!tip) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setTip(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTip(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [tip]);

  const box =
    size === "card"
      ? "inline-grid size-9 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-blue"
      : "inline-grid size-8 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-blue";
  const tone = favorited
    ? "border-electric-blue/35 bg-electric-blue/[0.08] text-electric-blue"
    : "border-mist bg-paper text-fog hover:border-electric-blue/30 hover:text-electric-blue";

  if (loginHref) {
    return (
      <span ref={rootRef} className="relative inline-flex">
        <Link
          href={loginHref}
          aria-label={`${label} 즐겨찾기 · 로그인 후 「${folder}」에 모을 수 있어요`}
          title={`로그인하면 「${folder}」에 모아 둘 수 있어요`}
          className={`${box} ${tone}`}
          onClick={(event) => event.stopPropagation()}
        >
          <StarIcon filled={false} />
        </Link>
      </span>
    );
  }

  return (
    <span ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        aria-label={
          favorited
            ? `${label} 즐겨찾기 해제 · 「${folder}」에서 빼기`
            : `${label} 즐겨찾기 · 「${folder}」에 모으기`
        }
        aria-pressed={favorited}
        aria-busy={pending || undefined}
        aria-describedby={tip ? tipId : undefined}
        disabled={disabled || pending}
        title={favorited ? `「${folder}」에서 빼기` : `「${folder}」에 모으기`}
        className={`${box} ${tone} disabled:opacity-60`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const nextSaved = !favorited;
          setTip(nextSaved ? "on" : "off");
          onToggle?.();
        }}
      >
        <StarIcon filled={favorited} />
      </button>
      {tip ? <FavoriteTip id={tipId} saved={tip === "on"} scope={scope} /> : null}
    </span>
  );
}
