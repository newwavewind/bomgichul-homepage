"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { GuestChatWidget } from "@/components/chat/GuestChatWidget";
import { ChatGlyph } from "@/components/chat/ChatUiKit";
import { fetchMe, type MeUser } from "@/lib/client-session";

type Conversations = ComponentProps<typeof ChatWidget>["initialConversations"];

/** /api/me 전 — 손님·회원 FAB 과 같은 자리·모양만 먼저 그린다 */
function ChatFabPlaceholder() {
  return (
    <div
      className="web-chat-launcher chat-launcher fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full"
      aria-hidden
      aria-busy="true"
    >
      <ChatGlyph name="message" />
      <span className="chat-launcher-dots" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

/**
 * 채팅 껍데기를 클라이언트에서 그린다 — Header 와 같은 까닭(쿠키를 읽는
 * 서버 컴포넌트가 레이아웃에 있으면 전 페이지가 동적 렌더로 떨어진다).
 * /api/me 는 Header 와 같은 프로미스를 나눠 쓰므로 왕복은 문서당 한 번이다.
 * 응답 전에는 FAB 자리만 먼저 두어 구석이 텅 비었다가 뜨는 느낌을 줄인다.
 */
export function ChatShell() {
  const pathname = usePathname();
  const [state, setState] = useState<
    | { status: "pending" }
    | { status: "guest" }
    | { status: "user"; user: MeUser; conversations: Conversations }
  >({ status: "pending" });
  const [forceOpen, setForceOpen] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    void fetchMe().then((me) => {
      if (!alive) return;
      if (me.user?.usernameSet) {
        setState({
          status: "user",
          user: me.user,
          conversations: me.conversations as Conversations,
        });
      } else {
        setState({ status: "guest" });
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const openFromQuery = () => {
      // 로그인·인증 화면에서는 열지 않는다 — 「로그인하고 채팅하기」 주소의 chat=1 때문에
      // 로그인 페이지 위에 채팅 창이 다시 떠서 로그인 단추를 가리고 있었다.
      if (/^\/(login|auth)(\/|$)/.test(window.location.pathname)) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get("chat") === "1") {
        setForceOpen(true);
        setOpenNonce((n) => n + 1);
      }
    };
    openFromQuery();
    const onOpen = () => {
      setForceOpen(true);
      setOpenNonce((n) => n + 1);
    };
    window.addEventListener("bomgichul:open-chat", onOpen);
    return () => window.removeEventListener("bomgichul:open-chat", onOpen);
  }, []);

  if (pathname === "/chat" || pathname?.startsWith("/chat/")) return null;
  if (state.status === "pending") return <ChatFabPlaceholder />;
  if (state.status === "guest")
    return <GuestChatWidget forceOpen={forceOpen} openNonce={openNonce} />;
  return (
    <ChatWidget
      user={{
        id: state.user.id,
        nickname: state.user.nickname,
        avatar_url: state.user.avatar_url,
        isAdmin: state.user.isAdmin,
      }}
      initialConversations={state.conversations}
      forceOpen={forceOpen}
      openNonce={openNonce}
    />
  );
}
