"use client";

import { useState } from "react";
import type { DmConversationPreview } from "@/types/database";
import { ChatMediaGallery, ChatRoomVault } from "@/components/chat/ChatExtras";
import { ChatGlyph } from "@/components/chat/ChatUiKit";

export function ChatRightInfoPanel({
  conversation,
  onlineIds,
  pinnedList,
  onClose,
  onOpenProfile,
  onJumpMessage,
  onToggleMute,
  onToggleArchive,
  onOpenStudy,
  onOpenManage,
}: {
  conversation: DmConversationPreview;
  onlineIds: Set<string>;
  pinnedList: Array<{ message_id: string; content: string; message_kind: string }>;
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
  onJumpMessage: (messageId: string) => void;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onOpenStudy: () => void;
  onOpenManage: () => void;
}) {
  const [tab, setTab] = useState<"info" | "media" | "vault">("info");

  return (
    <aside className="chat-info-panel" aria-label="대화방 정보">
      <div className="chat-chrome-top">
        <div className="chat-header">
          <div className="chat-header__row">
            <div className="chat-header__title">
              <h2 className="truncate font-display text-[15px]">방 정보</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="방 정보 닫기"
              className="chat-icon-button chat-focus"
            >
              <ChatGlyph name="close" />
            </button>
          </div>
        </div>
        <div className="flex gap-1 px-4 pb-3">
          {(
            [
              ["info", "개요"],
              ["media", "미디어"],
              ["vault", "서랍"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`chat-filter flex-1 ${tab === key ? "is-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "media" ? (
        <ChatMediaGallery conversationId={conversation.id} />
      ) : tab === "vault" ? (
        <ChatRoomVault conversationId={conversation.id} onOpenMessage={onJumpMessage} />
      ) : (
        <div className="chat-scroll-body flex-1 space-y-4 overflow-y-auto p-4">
          <div className="chat-card p-4 text-center">
            <h3 className="truncate font-display text-[15.5px] font-bold text-ink">
              {conversation.title}
            </h3>
            <p className="mt-1 text-[12px] text-fog">
              {conversation.kind === "topic"
                ? `공개 스터디방 · ${conversation.members.length || 1}명`
                : conversation.isGroup
                  ? `그룹 대화 · ${conversation.members.length}명`
                  : "1:1 대화"}
            </p>
            {conversation.study_dday || conversation.study_goal ? (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {conversation.study_dday ? (
                  <span className="chat-inline-tag">D-day · {conversation.study_dday}</span>
                ) : null}
                {conversation.study_goal ? (
                  <span className="rounded-full bg-[var(--chat-surface-soft)] px-2.5 py-0.5 text-[10.5px] font-semibold text-smoke">
                    {conversation.study_goal}
                  </span>
                ) : null}
              </div>
            ) : null}
            <div className="mt-3.5 flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                className="chat-pill-btn chat-pill-btn--ghost chat-focus"
              >
                <ChatGlyph name={conversation.mutedUntil ? "bell" : "mute"} />
                {conversation.mutedUntil ? "알림 켜기" : "무음"}
              </button>
              <button
                type="button"
                onClick={onOpenStudy}
                className="chat-pill-btn chat-pill-btn--soft chat-focus"
              >
                <ChatGlyph name="spark" />
                스터디 도구
              </button>
              <button
                type="button"
                onClick={onToggleArchive}
                className="chat-pill-btn chat-pill-btn--ghost chat-focus"
              >
                <ChatGlyph name="archive" />
                {conversation.archivedAt ? "보관 해제" : "보관"}
              </button>
            </div>
          </div>

          {pinnedList.length > 0 ? (
            <section>
              <p className="chat-label mb-2 flex items-center gap-1.5 px-1">
                <ChatGlyph name="pin" className="h-3.5 w-3.5 text-[var(--chat-accent)]" />
                고정된 공지 ({pinnedList.length})
              </p>
              <div className="space-y-1.5">
                {pinnedList.slice(0, 5).map((pin) => (
                  <button
                    key={pin.message_id}
                    type="button"
                    onClick={() => onJumpMessage(pin.message_id)}
                    className="chat-card block w-full px-3 py-2.5 text-left text-[12px] text-ink hover:border-[var(--chat-accent-ring)]"
                  >
                    <p className="line-clamp-2">{pin.content || pin.message_kind || "고정 메시지"}</p>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="chat-label">참여자 ({conversation.members.length})</p>
              <button
                type="button"
                onClick={onOpenManage}
                className="text-[11px] font-semibold text-[var(--chat-accent-strong)] hover:underline"
              >
                관리
              </button>
            </div>
            <div className="chat-card overflow-hidden">
              {conversation.members.slice(0, 30).map((member) => {
                const isOnline = onlineIds.has(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onOpenProfile(member.id)}
                    className="flex w-full items-center gap-2.5 border-b border-[var(--chat-border)] px-3 py-2.5 text-left last:border-0 hover:bg-[var(--chat-surface-soft)]"
                  >
                    <span
                      className="chat-avatar flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                      data-tone={(member.nickname.codePointAt(0) ?? 0) % 8}
                    >
                      {(member.nickname || "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
                      {member.nickname}
                    </span>
                    {isOnline ? <i className="chat-live-dot shrink-0" aria-label="접속 중" /> : null}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </aside>
  );
}
