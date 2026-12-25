"use client";

import Image from "next/image";
import Link from "next/link";
import { OceanRankBadge } from "@/components/ranks/OceanRankBadge";
import type { OceanRank } from "@/lib/ocean-ranks";
import { useEffect, useId, useRef, useState } from "react";
import {
  archiveBaseHref, communityBaseHref, communityScopeLabel, communityScopes,
  diaryBaseHref, faqBaseHref, scopeFromPathname, trackHubHref,
} from "@/lib/exam-track/community";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";

const exams = communityScopes.filter(isPublicCommunityScopeVisible);
const icons = {
  chat: "M6 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-6 4z M7 9h10M7 13h6",
  archive: "M3 8V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v11H3z M3 10h18",
  pen: "M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M18 2l4 4-11 11H7v-4z",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17v.2",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6",
  cards: "M7 3h13v16H7z M4 6v16h13 M13.5 7l1.5 3 2 1-2 1-1.5 3-1.5-3-2-1 2-1z",
  print: "M6 8V3h12v5M6 17H2V8h20v9h-4 M6 13h12v8H6z",
  pc: "M2 4h20v13H2z M12 17v4 M8 21h8",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 1 1 16 0z",
  bell: "M3 17h18l-2-3v-4a7 7 0 0 0-14 0v4z M10 20q2 3 4 0",
};

type MenuLink = [label: string, href: string, icon: keyof typeof icons];
const shortcuts: MenuLink[] = [
  ["전체 시험", "/", "grid"],
  ["일본어 마스터", "/japanese", "book"],
  ["기출 검색", "/search", "search"],
  ["카드 전시관", "/cards", "cards"],
  ["패턴 기본서", "/pattern-books", "book"],
  ["기출문제 출력", "/print-exams", "print"],
  ["PC Pro", "/pc-pro", "pc"],
  ["문의하기", "/contact", "help"],
];

type Props = {
  pathname: string;
  user?: { nickname: string; usernameSet: boolean; isAdmin?: boolean; oceanRank?: OceanRank | null } | null;
  unread: number;
  open: boolean;
  setOpen: (value: boolean) => void;
};

export function SiteMenu({ pathname, user, unread, open, setOpen }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [scope, setScope] = useState(() => {
    const current = scopeFromPathname(pathname);
    return exams.includes(current) ? current : exams[0];
  });

  const [choosing, setChoosing] = useState(false);
  const [query, setQuery] = useState("");
  const picker = useRef<HTMLButtonElement>(null);
  const matching = exams.filter((exam) =>
    communityScopeLabel(exam).replaceAll(" ", "").includes(query.replace(/\s/g, "")),
  );

  function choose(exam: typeof scope) {
    setScope(exam);
    setChoosing(false);
    picker.current?.closest("nav")?.scrollTo({ top: 0 });
    picker.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (choosing) {
          setChoosing(false);
          picker.current?.focus();
          return;
        }
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, setOpen, choosing]);

  const examLinks: MenuLink[] = [
    ["커뮤니티", communityBaseHref(scope), "chat"],
    ["자료실", archiveBaseHref(scope), "archive"],
    ["수험일기", diaryBaseHref(scope), "pen"],
    ["학습 홈", trackHubHref(scope), "book"],
    ["이용 안내", faqBaseHref(scope), "help"],
  ];
  const profileHref = user?.usernameSet ? "/profile" : "/onboarding";
  const account: MenuLink[] = user ? [
    [unread ? `알림 (${unread})` : "알림", "/notifications", "bell"],
  ] : [["로그인", "/login", "user"]];
  if (user?.isAdmin) account.push(["관리", "/admin", "grid"]);

  function row([label, href, icon]: MenuLink) {
    const active = pathname === href || (href !== "/" && href !== trackHubHref(scope) && pathname.startsWith(href + "/"));
    const className = `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-snow focus-visible:outline-2 focus-visible:outline-carbon ${
      active ? "bg-[var(--color-choice-selected)] text-carbon" : "text-ink"
    }`;
    const inner = (
      <>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-fog">
          <path d={icons[icon]} />
        </svg>
        {label}
        {active && <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="ml-auto">
          <path d="M3 8l3.5 3.5L13 5" />
        </svg>}
      </>
    );
    if (href === "/japanese") {
      return (
        <a key={href} href={href} onClick={() => setOpen(false)} className={className}>
          {inner}
        </a>
      );
    }
    return (
      <Link key={href} href={href === "/contact" ? `/contact?exam=${scope}` : href} prefetch={false} aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={className}>
        {inner}
      </Link>
    );
  }

  return (
    <div ref={root} className="shrink-0 sm:relative">
      <button
        type="button" ref={trigger} aria-label="전체 메뉴" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => {
          if (!open) root.current?.closest("header")?.querySelector("details[open]")?.removeAttribute("open");
          setChoosing(false);
          setOpen(!open);
        }}
        className="relative inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[14px] font-medium text-ink hover:bg-snow focus-visible:outline-carbon aria-expanded:text-carbon"
      >
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d={open ? "M4 4l12 12M4 16 16 4" : "M3 5h14M3 10h14M3 15h14"} />
        </svg>
        메뉴
        {user && unread > 0 && <span aria-label="새 알림" className="absolute -right-1 -top-1 size-2.5 rounded-full bg-red-500 ring-2 ring-paper md:hidden" />}
      </button>
      {open && (
        <nav id={id} aria-label="전체 메뉴"
          className="absolute inset-x-3 top-full z-50 max-h-[calc(100dvh-144px-env(safe-area-inset-bottom))] sm:max-h-[calc(100dvh-88px-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain rounded-2xl border border-mist bg-paper p-2 text-ink shadow-[0_12px_44px_rgba(15,35,65,.18)] sm:inset-x-auto sm:left-0 sm:mt-2 sm:w-[336px]">
          {user && !choosing && (
            <Link
              href={profileHref}
              prefetch={false}
              aria-current={pathname === profileHref ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="mb-1 flex min-h-[72px] items-center gap-3 rounded-xl border border-blue-400/25 bg-gradient-to-br from-blue-500/15 via-indigo-400/10 to-sky-400/10 px-3 py-2.5 transition-colors hover:border-blue-400/60 focus-visible:outline-2 focus-visible:outline-carbon"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-paper text-carbon shadow-sm ring-1 ring-blue-400/20">
                {user.usernameSet && user.oceanRank ? (
                  <OceanRankBadge rank={user.oceanRank} size="md" variant="icon" />
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                    <path d={icons.user} />
                  </svg>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[12px] font-semibold text-carbon">
                  {user.usernameSet ? "내 프로필" : "아이디 설정"}
                  {user.usernameSet && user.oceanRank && (
                    <span className="truncate rounded-full bg-paper px-2 py-0.5 text-[11px] text-ink">Lv.{user.oceanRank.level} {user.oceanRank.name}</span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-[17px] font-bold leading-snug tracking-tight">{user.usernameSet ? user.nickname : "아이디 만들기"}</span>
              </span>
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-carbon" aria-hidden>
                <path d="m8 5 5 5-5 5" />
              </svg>
            </Link>
          )}
          <div className="sticky -top-2 z-10 mb-1 bg-paper pb-1 pt-0.5">
            <button
              type="button"
              ref={picker}
              aria-expanded={choosing}
              aria-label={`시험 선택, 현재 ${communityScopeLabel(scope)}`}
              onClick={() => {
                setQuery("");
                setChoosing(!choosing);
                picker.current?.closest("nav")?.scrollTo({ top: 0 });
              }}
              className="flex min-h-[68px] w-full items-center gap-3 rounded-xl bg-gradient-to-r from-blue-500/10 to-teal-400/10 px-3 text-left hover:bg-snow focus-visible:outline-carbon"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-paper shadow-sm">
                <Image src="/brand/book-sprout-mark.svg" width={28} height={28} unoptimized alt="" />
              </span>
              <span className="min-w-0">
                <span className="block text-[12px] font-medium text-fog">선택한 시험</span>
                <span className="block text-[16px] font-bold leading-snug tracking-tight text-ink">{communityScopeLabel(scope)}</span>
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-paper px-2.5 py-1.5 text-[13px] font-semibold text-carbon shadow-sm">
                {choosing ? "접기" : "변경"}
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={choosing ? "rotate-180" : ""}>
                  <path d="M3 6l5 5 5-5" />
                </svg>
              </span>
            </button>
            {choosing && (
              <label className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-mist px-3 text-fog focus-within:border-carbon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d={icons.search} /></svg>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && matching.length === 1) choose(matching[0]);
                  }}
                  placeholder="시험명 검색" aria-label="시험명 검색"
                  className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none" />
              </label>
            )}
          </div>
          {choosing ? (
            <div role="group" aria-label="시험 목록" className="grid gap-0.5">
              {matching.map((exam) => (
                <button
                  key={exam}
                  type="button"
                  aria-pressed={scope === exam}
                  onClick={() => choose(exam)}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-left text-[15px] font-medium text-ink hover:bg-snow focus-visible:outline-carbon aria-pressed:bg-[var(--color-choice-selected)] aria-pressed:font-semibold aria-pressed:text-carbon"
                >
                  {communityScopeLabel(exam)}
                  {scope === exam && (
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
                      <circle cx="10" cy="10" r="10" fill="currentColor" />
                      <path d="M5.5 10l3 3 6-6" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              ))}
              {!matching.length && <p role="status" className="px-3 py-6 text-center text-[14px] text-fog">일치하는 시험이 없습니다.</p>}
            </div>
          ) : (
          <>
          {examLinks.map(row)}
          <p className="mx-2 mb-1 mt-2 border-t border-mist pt-3 text-[13px] font-semibold text-fog">바로가기</p>
          {shortcuts.map(row)}
          <div className="mt-2 border-t border-mist pt-2 md:hidden">
            {account.map(row)}
            {user && <form action="/auth/signout" method="post">
              <button className="min-h-11 w-full rounded-xl px-3 text-left text-[14px] text-fog hover:bg-snow" type="submit">로그아웃</button>
            </form>}
          </div>
          </>
          )}
        </nav>
      )}
    </div>
  );
}
