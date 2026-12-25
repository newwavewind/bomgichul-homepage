"use client";

import { useState } from "react";

export const BOM_STUDY_PACK = [
  { emoji: "🎯", title: "합격 기원", text: "🎯 합격 기원! 오늘도 끝까지 화이팅" },
  { emoji: "🔥", title: "열공 중", text: "🔥 지금 집중 모드! 같이 달려요" },
  { emoji: "🙋", title: "질문 있어요", text: "🙋 이 문제 같이 봐주실 분 계신가요?" },
  { emoji: "💪", title: "오답 정복", text: "💪 틀린 문제 확실히 짚고 넘어가요" },
  { emoji: "☕", title: "잠깐 휴식", text: "☕ 잠깐 숨 돌리고 다시 시작해요" },
  { emoji: "✅", title: "목표 완료", text: "✅ 오늘 학습 목표 완료했습니다!" },
  { emoji: "📚", title: "회독 가자", text: "📚 기출 회독 시작합니다!" },
  { emoji: "👏", title: "수고했어요", text: "👏 오늘 하루도 정말 수고 많으셨어요" },
  { emoji: "🙏", title: "감사해요", text: "🙏 친절한 해설 정말 감사합니다!" },
] as const;

const QUICK_EMOJIS = [
  "😊", "😂", "🥹", "👍", "🔥", "❤️", "👏", "🙌",
  "✨", "🎉", "💪", "🎯", "📚", "📝", "☕", "⏰",
  "🤔", "😅", "😭", "😮", "🙏", "💯", "✅", "📌",
  "💡", "🧠", "⚡", "🍀", "🌟", "🫶", "🫡", "🤝",
] as const;

export function ChatEmojiPicker({
  onInsertEmoji,
  onSendSticker,
  onClose,
}: {
  onInsertEmoji: (emoji: string) => void;
  onSendSticker: (text: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"sticker" | "emoji">("sticker");

  return (
    <div className="chat-emoji-popover" role="dialog" aria-label="이모지 및 학습 스티커">
      <div className="flex items-center justify-between border-b border-[var(--chat-border)] px-3 py-2">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab("sticker")}
            className={`chat-filter ${tab === "sticker" ? "is-active" : ""}`}
          >
            봄기출 스티커
          </button>
          <button
            type="button"
            onClick={() => setTab("emoji")}
            className={`chat-filter ${tab === "emoji" ? "is-active" : ""}`}
          >
            이모지
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] font-semibold text-fog hover:text-ink"
        >
          닫기
        </button>
      </div>

      {tab === "sticker" ? (
        <div className="grid grid-cols-3 gap-1.5 p-2.5">
          {BOM_STUDY_PACK.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                onSendSticker(item.text);
                onClose();
              }}
              className="chat-sticker-tile chat-focus"
            >
              <span className="text-2xl leading-none">{item.emoji}</span>
              <span className="mt-1.5 text-[11px] font-semibold text-ink">{item.title}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-8 gap-1 p-2.5">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onInsertEmoji(emoji)}
              className="chat-focus flex h-9 w-9 items-center justify-center rounded-xl text-[19px] transition hover:scale-110 hover:bg-[var(--chat-surface-soft)]"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
