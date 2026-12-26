"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { fetchMe, type MeUser } from "@/lib/client-session";
import { ChatGlyph } from "@/components/chat/ChatUiKit";
import "@/components/chat/chat-polish.css";

type Conversations = ComponentProps<typeof ChatWidget>["initialConversations"];

export function FullScreenChatPage() {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "guest" }
    | { status: "user"; user: MeUser; conversations: Conversations }
  >({ status: "loading" });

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

  if (state.status === "loading") {
    return (
      <div className="flex h-[calc(100dvh-53px)] items-center justify-center bg-[var(--color-cream)] md:h-[calc(100dvh-69px)]">
        <p className="font-display text-sm text-fog">봄기출 메신저를 불러오는 중…</p>
      </div>
    );
  }

  if (state.status === "guest") {
    return (
      <div className="flex h-[calc(100dvh-53px)] items-center justify-center bg-[var(--color-cream)] p-6 md:h-[calc(100dvh-69px)]">
        <div className="chat-panel max-w-md rounded-[28px] p-8 text-center">
          <span className="chat-empty-icon mx-auto">
            <ChatGlyph name="message" />
          </span>
          <h1 className="font-display text-xl font-bold text-ink">
            봄기출 메신저
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-smoke">
            로그인하고 1,200명 이상의 수험생과 실시간 기출·오답·스터디방 대화를 시작해 보세요.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link
              href={`/login?next=${encodeURIComponent("/chat")}`}
              className="chat-primary chat-focus text-sm"
            >
              로그인하고 시작하기
            </Link>
            <Link
              href="/"
              className="chat-pill-btn chat-pill-btn--ghost h-[42px] px-5 text-sm"
            >
              홈으로
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100dvh-53px)] w-full overflow-hidden md:h-[calc(100dvh-69px)]">
      <ChatWidget
        mode="fullscreen"
        user={{
          id: state.user.id,
          nickname: state.user.nickname,
          avatar_url: state.user.avatar_url,
          isAdmin: state.user.isAdmin,
        }}
        initialConversations={state.conversations}
        forceOpen
      />
    </div>
  );
}
