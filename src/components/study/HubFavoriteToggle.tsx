"use client";

import Link from "next/link";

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

export function HubFavoriteToggle({
  favorited,
  pending = false,
  disabled = false,
  loginHref,
  label,
  onToggle,
  size = "card",
}: {
  favorited: boolean;
  pending?: boolean;
  disabled?: boolean;
  /** 비로그인이면 링크로 로그인 유도 */
  loginHref?: string | null;
  label: string;
  onToggle?: () => void;
  size?: "card" | "inline";
}) {
  const box =
    size === "card"
      ? "inline-grid size-9 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-blue"
      : "inline-grid size-8 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-blue";
  const tone = favorited
    ? "border-electric-blue/35 bg-electric-blue/[0.08] text-electric-blue"
    : "border-mist bg-paper text-fog hover:border-electric-blue/30 hover:text-electric-blue";

  if (loginHref) {
    return (
      <Link
        href={loginHref}
        aria-label={`${label} 즐겨찾기 · 로그인 후 저장`}
        title="로그인 후 저장"
        className={`${box} ${tone}`}
        onClick={(event) => event.stopPropagation()}
      >
        <StarIcon filled={false} />
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-label={favorited ? `${label} 즐겨찾기 해제` : `${label} 즐겨찾기`}
      aria-pressed={favorited}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      title={favorited ? "즐겨찾기 해제" : "즐겨찾기"}
      className={`${box} ${tone} disabled:opacity-60`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle?.();
      }}
    >
      <StarIcon filled={favorited} />
    </button>
  );
}
