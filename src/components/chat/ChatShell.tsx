"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { fetchMe, type MeUser } from "@/lib/client-session";
import type { DmConversationPreview } from "@/types/database";

type ContactProfile = {
  id: string;
  nickname: string;
  avatar_url: string | null;
};

const LazyChatWidget = dynamic(
  () => import("@/components/chat/ChatWidget").then((mod) => ({ default: mod.ChatWidget })),
  { ssr: false },
);

const LazyGuestChatWidget = dynamic(
  () =>
    import("@/components/chat/GuestChatWidget").then((mod) => ({
      default: mod.GuestChatWidget,
    })),
  { ssr: false },
);

/**
 * 초기 번들에 ChatWidget(300KB+)·chat-polish.css(60KB)를 싣지 않기 위한 경량 플로팅 버튼.
 * 게스트는 누를 때만 GuestChatWidget을 불러오고, 로그인 사용자는 클릭 또는 유휴 시점에 ChatWidget을 마운트한다.
 */
function LightweightChatFab({
  onClick,
  unreadTotal = 0,
  busy = false,
}: {
  onClick?: () => void;
  unreadTotal?: number;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label="채팅 열기"
      aria-busy={busy || undefined}
      title="봄기출 채팅"
      className="web-chat-launcher fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#3b63f6] to-[#6366f1] text-white shadow-[0_12px_28px_-6px_rgba(59,99,246,0.52)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b63f6]"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M16.5 9.5a6.5 6.5 0 0 1-6.5 6.5H6.5L3 18v-5.2A6.5 6.5 0 1 1 16.5 9.5Z" />
        <path d="M7 8.3h6M7 11.2h4" />
      </svg>
      {unreadTotal > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1 font-display text-[10px] font-bold text-white shadow-sm">
          {unreadTotal > 9 ? "9+" : unreadTotal}
        </span>
      ) : null}
    </button>
  );
}

/**
 * 채팅 껍데기를 클라이언트에서 지연 마운트한다.
 * - 비로그인 게스트: 채팅 버튼을 누르기 전까지 채팅 JS/CSS(360KB+)와 Realtime 연결 비용 0
 * - 로그인 회원: 클릭 시 즉시 마운트, 클릭 전에는 4초 유휴 뒤 백그라운드 마운트로 전역 수신 알림 유지
 */
export function ChatShell() {
  const pathname = usePathname();
  const [state, setState] = useState<
    | { status: "pending" }
    | { status: "guest" }
    | { status: "user"; user: MeUser; conversations: DmConversationPreview[] }
  >({ status: "pending" });
  const [mounted, setMounted] = useState(false);
  const [forceOpen, setForceOpen] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [pendingContact, setPendingContact] = useState<ContactProfile | null>(null);
  const widgetReadyRef = useRef(false);

  const handleWidgetReady = useCallback(() => {
    widgetReadyRef.current = true;
  }, []);

  const handleInitialContactHandled = useCallback(() => {
    setPendingContact(null);
  }, []);

  useEffect(() => {
    if (pathname === "/chat" || pathname?.startsWith("/chat/")) {
      widgetReadyRef.current = false;
    }
  }, [pathname]);

  useEffect(() => {
    let alive = true;
    void fetchMe().then((me) => {
      if (!alive) return;
      if (me.user?.usernameSet) {
        setState({
          status: "user",
          user: me.user,
          conversations: (me.conversations ?? []) as DmConversationPreview[],
        });
      } else {
        setState({ status: "guest" });
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // 로그인 회원은 초기 페인트가 끝난 유휴 시점(4초 뒤)에 ChatWidget을 마운트해 전역 수신 토스트를 유지한다.
  useEffect(() => {
    if (mounted || state.status !== "user") return;
    const timer = window.setTimeout(() => setMounted(true), 4000);
    return () => window.clearTimeout(timer);
  }, [mounted, state.status]);

  useEffect(() => {
    const openFromQuery = () => {
      if (/^\/(login|auth)(\/|$)/.test(window.location.pathname)) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get("chat") === "1") {
        setMounted(true);
        setForceOpen(true);
        setOpenNonce((n) => n + 1);
      }
    };
    openFromQuery();
    const onOpen = () => {
      setMounted(true);
      setForceOpen(true);
      setOpenNonce((n) => n + 1);
    };
    const onContactSupport = (event: Event) => {
      if (widgetReadyRef.current) return;
      const detail = (event as CustomEvent<ContactProfile>).detail;
      if (detail?.id) {
        event.preventDefault();
        setPendingContact(detail);
      }
      setMounted(true);
      setForceOpen(true);
      setOpenNonce((n) => n + 1);
    };
    window.addEventListener("bomgichul:open-chat", onOpen);
    window.addEventListener("bomgichul:contact-support", onContactSupport);
    return () => {
      window.removeEventListener("bomgichul:open-chat", onOpen);
      window.removeEventListener("bomgichul:contact-support", onContactSupport);
    };
  }, []);

  const unreadTotal = useMemo(() => {
    if (state.status !== "user") return 0;
    return state.conversations.reduce((sum, item) => sum + (item.unreadCount ?? 0), 0);
  }, [state]);

  if (pathname === "/chat" || pathname?.startsWith("/chat/")) return null;
  if (state.status === "pending") return <LightweightChatFab busy />;

  if (!mounted) {
    return (
      <LightweightChatFab
        unreadTotal={unreadTotal}
        onClick={() => {
          setMounted(true);
          setForceOpen(true);
          setOpenNonce((n) => n + 1);
        }}
      />
    );
  }

  if (state.status === "guest") {
    return <LazyGuestChatWidget forceOpen={forceOpen} openNonce={openNonce} />;
  }

  return (
    <LazyChatWidget
      user={{
        id: state.user.id,
        nickname: state.user.nickname,
        avatar_url: state.user.avatar_url,
        isAdmin: state.user.isAdmin,
      }}
      initialConversations={state.conversations}
      forceOpen={forceOpen}
      openNonce={openNonce}
      initialContact={pendingContact}
      onInitialContactHandled={handleInitialContactHandled}
      onReady={handleWidgetReady}
    />
  );
}
