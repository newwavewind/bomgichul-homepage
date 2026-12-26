"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { OnlineUser } from "@/types/database";
import { TOPIC_TEASERS } from "@/lib/chat/features";
import "@/components/chat/chat-polish.css";
import { BrandChatFab, ChatGlyph } from "@/components/chat/ChatUiKit";

export function GuestChatWidget({
  forceOpen = false,
  openNonce = 0,
}: {
  forceOpen?: boolean;
  openNonce?: number;
}) {
  const [open, setOpen] = useState(forceOpen || openNonce !== 0);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const html = document.documentElement;
    const body = document.body;
    let locked = false;
    let prevHtmlOverflow = "";
    let prevBodyOverflow = "";
    let prevBodyOverscroll = "";
    const lock = () => {
      if (locked) return;
      locked = true;
      prevHtmlOverflow = html.style.overflow;
      prevBodyOverflow = body.style.overflow;
      prevBodyOverscroll = body.style.overscrollBehavior;
      html.style.overflow = "hidden";
      body.style.overflow = "hidden";
      body.style.overscrollBehavior = "none";
    };
    const unlock = () => {
      if (!locked) return;
      locked = false;
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
    const sync = () => {
      if (mq.matches) lock();
      else unlock();
    };
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      unlock();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      const scrollable = target?.closest<HTMLElement>(".chat-scroll-body");
      if (scrollable && panel.contains(scrollable)) {
        const atTop = scrollable.scrollTop <= 0 && event.deltaY < 0;
        const atBottom =
          scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 &&
          event.deltaY > 0;
        if (atTop || atBottom || scrollable.scrollHeight <= scrollable.clientHeight + 1) {
          event.preventDefault();
        }
        return;
      }
      const fallbackScroll = panel.querySelector<HTMLElement>(".chat-scroll-body");
      if (fallbackScroll && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
        fallbackScroll.scrollTop += event.deltaY;
        event.preventDefault();
      }
    };
    panel.addEventListener("wheel", onWheel, { passive: false });
    return () => panel.removeEventListener("wheel", onWheel);
  }, [open]);

  const [openRequest, setOpenRequest] = useState({ forceOpen, openNonce });
  if (openRequest.forceOpen !== forceOpen || openRequest.openNonce !== openNonce) {
    setOpenRequest({ forceOpen, openNonce });
    if (forceOpen || openNonce !== 0) setOpen(true);
  }

  useEffect(() => {
    if (!open || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const channel = supabase.channel("homepage-presence");
    channel.on("presence", { event: "sync" }, () => {
      const found = Object.values(channel.presenceState<OnlineUser>()).flat();
      setOnlineUsers(
        [...new Map(found.map((item) => [item.user_id, item])).values()].sort(
          (a, b) => a.nickname.localeCompare(b.nickname, "ko"),
        ),
      );
    });
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [open]);

  const loginHref = `/login?next=${encodeURIComponent("/?chat=1")}`;

  return (
    <>
      <BrandChatFab
        onClick={() => setOpen((value) => !value)}
        badge={
          open && onlineUsers.length > 0 ? (
            <span className="chat-launcher-badge absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-display text-[10px] font-bold">
              {onlineUsers.length}
            </span>
          ) : null
        }
      />

      {open ? (
        <section
          ref={panelRef}
          aria-label="봄기출 채팅"
          className="chat-panel chat-panel--guest chat-panel-enter fixed inset-0 z-[60] flex flex-col overflow-hidden sm:inset-auto sm:bottom-24 sm:right-5 sm:h-[min(82dvh,720px)] sm:w-[min(92vw,440px)] sm:rounded-[28px]"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            swipeStartRef.current = touch
              ? { x: touch.clientX, y: touch.clientY }
              : null;
          }}
          onTouchEnd={(event) => {
            const start = swipeStartRef.current;
            const touch = event.changedTouches[0];
            swipeStartRef.current = null;
            if (!start || !touch) return;
            if (
              touch.clientX - start.x > 80 &&
              Math.abs(touch.clientY - start.y) < 70
            )
              setOpen(false);
          }}
        >
          <div className="chat-chrome-top chat-chrome-top--hub">
            <header className="flex items-start gap-3 px-6 py-5">
              <div className="min-w-0 flex-1">
                <p className="chat-eyebrow">
                  <ChatGlyph name="spark" className="h-3.5 w-3.5" />
                  봄기출 스터디 라운지
                </p>
                <h2 className="chat-title mt-1.5 font-display">
                  함께 공부해요
                </h2>
                <p className="chat-subtitle mt-1 flex items-center gap-1.5">
                  <i className="chat-live-dot" aria-hidden="true" />
                  지금 {onlineUsers.length}명이 같이 공부 중
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="chat-icon-button chat-focus"
              >
                <ChatGlyph name="close" />
              </button>
            </header>
          </div>

          <div className="chat-scroll-body min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="chat-guest-card rounded-[22px] p-4">
              <p className="chat-section-heading flex items-center gap-2 font-display text-[13px] font-bold">
                <ChatGlyph name="friends" className="h-4 w-4 text-[var(--chat-accent)]" />
                지금 함께 공부 중인 사람
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {onlineUsers.length ? (
                  onlineUsers.map((online) => (
                    <span
                      key={online.user_id}
                      className="chat-presence-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium"
                    >
                      <i className="chat-presence-dot h-1.5 w-1.5 rounded-full" aria-hidden="true" />
                      {online.nickname}
                    </span>
                  ))
                ) : (
                  <span className="chat-meta">현재 표시할 접속자가 없어요.</span>
                )}
              </div>
            </div>

            <div className="mt-4">
              <p className="chat-section-head__title mb-2.5 px-0.5">
                로그인하면 바로 들어갈 수 있는 스터디방
              </p>
              <div className="chat-room-grid">
                {TOPIC_TEASERS.map((topic) => (
                  <Link
                    key={topic.key}
                    href={loginHref}
                    className="chat-room-card chat-focus"
                  >
                    <div className="chat-room-card__top">
                      <span className="chat-room-icon">
                        <ChatGlyph name="study" />
                      </span>
                      <span className="chat-room-action">
                        입장
                        <ChatGlyph name="arrowRight" className="h-3 w-3" />
                      </span>
                    </div>
                    <div>
                      <b className="block font-display text-[13.5px]">
                        {topic.label}
                      </b>
                      <small>{topic.blurb}</small>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="chat-guest-invite mt-4 rounded-[24px] p-6 text-center">
              <span className="chat-guest-invite-icon mx-auto" aria-hidden="true">
                <ChatGlyph name="spark" />
              </span>
              <h3 className="mt-3 font-display text-[16px] font-bold text-ink">
                로그인하고 바로 대화하기
              </h3>
              <p className="mt-1.5 chat-meta leading-relaxed">
                과목 스터디방 · 기출/오답 공유 · 타이머 · OX 폴 · @멘션
                <br />
                개인 대화와 기록은 로그인 후에만 볼 수 있어요.
              </p>
              <Link
                href={loginHref}
                className="chat-primary chat-focus mt-5 text-[13.5px]"
              >
                로그인하고 채팅하기
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
