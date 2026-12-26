"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SiteMenu } from "./SiteMenu";
import { LogoMark } from "@/components/illustrations/LogoMark";
import { AppearanceControls } from "@/components/layout/AppearanceControls";
import { OceanRankBadge } from "@/components/ranks/OceanRankBadge";
import type { OceanRank } from "@/lib/ocean-ranks";

/** 아래로 스크롤하면 숨기고, 위로 올리면 다시 보이게 */
function useHideHeaderOnScroll() {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    const resetId = window.setTimeout(() => setHidden(false), 0);
    lastY.current = window.scrollY;
    return () => window.clearTimeout(resetId);
  }, [pathname]);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        if (y < 24) {
          setHidden(false);
        } else if (delta > 8) {
          setHidden(true);
        } else if (delta < -8) {
          setHidden(false);
        }
        lastY.current = y;
        ticking.current = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return hidden;
}

interface HeaderNavProps {
  user?: {
    id: string;
    nickname: string;
    usernameSet: boolean;
    isAdmin?: boolean;
    oceanRank?: OceanRank | null;
  } | null;
  unreadCount?: number;
  /** 로그인 흔적이 있는 첫 그림 — 「무료로 시작」이 깜빡 보이지 않게 자리만 비워 둔다 */
  authPending?: boolean;
}

function AccountCluster({
  user,
  unread,
  compact = false,
  authPending = false,
  pathname,
}: {
  user: HeaderNavProps["user"];
  unread: number;
  compact?: boolean;
  authPending?: boolean;
  pathname: string | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setMenuOpen(false), 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  if (!user) {
    if (authPending) {
      // 로그인해 둔 사람의 첫 그림 — 알림·프로필 자리 스켈레톤으로 「무료로 시작」 깜빡임을 막는다.
      return (
        <div
          className={`flex items-center ${compact ? "gap-1" : "gap-1.5"}`}
          aria-hidden
          aria-busy="true"
        >
          <div className="size-9 animate-pulse rounded-xl bg-slate-200/70" />
          <div
            className={`h-9 animate-pulse rounded-xl bg-slate-200/70 ${compact ? "w-14" : "w-16"}`}
          />
        </div>
      );
    }
    return (
      <div className={`flex items-center ${compact ? "gap-1.5" : "gap-2"}`}>
        <Link
          href="/login"
          className="inline-flex h-9 items-center rounded-xl border border-slate-200/90 bg-white px-3 font-display text-[13px] font-medium text-[color:light-dark(#0066D6,var(--color-carbon))] transition-colors dark:text-carbon hover:border-[#007AFF]/40 hover:bg-[#007AFF]/[0.06]"
        >
          로그인
        </Link>
      </div>
    );
  }

  const profileHref = user.usernameSet ? "/profile" : "/onboarding";

  return (
    <div className={`flex items-center ${compact ? "gap-1" : "gap-1.5"}`}>
      {user.isAdmin ? (
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center rounded-full px-3 font-display text-[12px] font-medium text-slate-500 hover:bg-white/70"
        >
          관리
        </Link>
      ) : null}
      <Link
        href="/notifications"
        className="relative flex size-11 items-center justify-center rounded-full bg-white/80 font-display text-[15px] text-ink shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] transition-colors hover:bg-white"
        aria-label="알림"
      >
        <span aria-hidden>🔔</span>
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ef4444] px-1 font-display text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </Link>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          className="flex min-h-11 max-w-[7.5rem] items-center gap-1 truncate rounded-full bg-white/80 px-3 font-display text-[13px] font-medium text-ink shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] hover:bg-white"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="truncate">
            {user.usernameSet ? user.nickname : "아이디"}
          </span>
          {user.usernameSet && user.oceanRank ? (
            <OceanRankBadge rank={user.oceanRank} variant="icon" />
          ) : null}
        </button>
        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 z-50 mt-2 w-40 overflow-hidden rounded-2xl border border-slate-200/80 bg-white py-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)]"
          >
            <Link
              href={profileHref}
              role="menuitem"
              className="block px-3.5 py-2.5 font-display text-[13px] font-medium text-ink hover:bg-slate-50"
              onClick={() => setMenuOpen(false)}
            >
              {user.usernameSet ? "내 프로필" : "아이디 설정"}
            </Link>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                role="menuitem"
                className="w-full px-3.5 py-2.5 text-left font-display text-[13px] font-medium text-slate-500 hover:bg-slate-50"
              >
                로그아웃
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SiteHeader({
  user,
  unread,
  authPending,
}: HeaderNavProps & { unread: number }) {
  const pathname = usePathname();
  const hidden = useHideHeaderOnScroll();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return (
    <header
      className={`sticky top-0 z-50 border-b border-mist bg-paper/95 backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none ${
        hidden && !open ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="relative mx-auto flex max-w-[var(--page-max-width)] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <LogoMark />
        <SiteMenu user={user} unread={unread} open={open} setOpen={setOpen} pathname={pathname} />
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden md:block">
            <AccountCluster user={user} unread={unread} authPending={authPending} pathname={pathname} />
          </div>
          {!user && !authPending && (
            <Link href="/login" className="hidden min-h-11 items-center px-1 text-[13px] font-medium text-ink min-[360px]:inline-flex md:hidden">
              로그인
            </Link>
          )}
          <AppearanceControls />
        </div>
      </div>
    </header>
  );
}


export function HeaderNav({ user, unreadCount = 0, authPending = false }: HeaderNavProps) {
  const [polledUnread, setPolledUnread] = useState<number | null>(null);
  const unread = user ? (polledUnread ?? unreadCount) : 0;

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    let lastFetchedAt = Date.now();
    const controller = new AbortController();

    const fetchUnread = async (force = false) => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastFetchedAt < 60_000) return;
      lastFetchedAt = now;
      try {
        const res = await fetch("/api/notifications/unread-count", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { unreadCount?: number };
        if (!cancelled && typeof json.unreadCount === "number") {
          setPolledUnread(json.unreadCount);
        }
      } catch {
        // ignore
      }
    };

    const intervalId = window.setInterval(() => void fetchUnread(true), 120_000);
    const onFocus = () => void fetchUnread(false);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      controller.abort();
    };
  }, [user]);

  return <SiteHeader user={user} unread={unread} authPending={authPending} />;
}
