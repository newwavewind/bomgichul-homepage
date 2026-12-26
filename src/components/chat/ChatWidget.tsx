"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  ChatMember,
  DmAttachment,
  DmConversationPreview,
  DmMessage,
  Friendship,
  OnlineUser,
} from "@/types/database";
import { formatKstChatTime } from "@/lib/datetime";
import { ChatProfileModal } from "@/components/chat/ChatProfileModal";
import {
  ExamCardBubble,
  WrongShareBubble,
  TimerBubble,
  PollBubble,
  MockInviteBubble,
  MockResultBubble,
  SpoilerChip,
  CheckinBubble,
  SystemBubble,
  ScheduleShareBubble,
  ReminderBubble,
  NoteCardBubble,
  LiveSessionBubble,
} from "@/components/chat/ChatRichBubbles";
import { ChatKeywordButton, useChatPrefs, useTopicRooms } from "@/components/chat/ChatFeatureHooks";
import { peekChatShareDraft, clearChatShareDraft } from "@/components/chat/ShareToChatButton";
import {
  ChatGlobalSearch,
  ChatMediaGallery,
  ChatStudyCalendar,
  ChatRoomVault,
} from "@/components/chat/ChatExtras";
import {
  extractMentionUserIds,
  messageMatchesKeywords,
  TOPIC_TEASERS,
  COMMUNITY_HOME_GROUPS,
  STUDY_STICKERS,
  SOCIAL_REACTIONS,
  stickerLabel,
  parseGichulInlineQuery,
  type ExamCardPayload,
  type WrongSharePayload,
  type TimerPayload,
  type PollPayload,
  type MockInvitePayload,
  type MockResultPayload,
  type CheckinPayload,
  type ScheduleSharePayload,
  type ReminderPayload,
  type NoteCardPayload,
  type LiveSessionPayload,
} from "@/lib/chat/features";
import { EXAM_SUBJECTS } from "@/lib/constants";
import { communityBaseHref } from "@/lib/exam-track/community";
import type { CommunityScope, DmBookmarkFolder } from "@/types/database";
import "@/components/chat/chat-polish.css";
import {
  BrandChatFab,
  ChatToast,
  ChatSheet,
  OverflowMenu,
  ChatEmptyState,
  ComposerPlusSheet,
  ChatBackButton,
  ChatHeaderAction,
  ChatGlyph,
} from "@/components/chat/ChatUiKit";
import { ChatSharePicker, type PickedShare } from "@/components/chat/ChatSharePicker";
import { ChatVoicePlayer } from "@/components/chat/ChatVoicePlayer";
import { ChatEmojiPicker } from "@/components/chat/ChatEmojiPicker";
import { ChatThreadSearchBar } from "@/components/chat/ChatThreadSearchBar";
import { ChatRightInfoPanel } from "@/components/chat/ChatRightInfoPanel";
import {
  isBrokenAvatarUrl,
  markBrokenAvatarUrl,
  normalizeAvatarUrl,
} from "@/lib/chat/avatar-cache";
import {
  isChatSoundMuted,
  playChatChime,
  setChatSoundMuted,
} from "@/lib/chat/sound";
import {
  extractClientLinkPreview,
  tokenizeRichChatText,
} from "@/lib/chat/text-format";
import { randomId } from "@/lib/random-id";

type ChatUser = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  isAdmin: boolean;
};
type View =
  | "list"
  | "friends"
  | "thread"
  | "new-group"
  | "search"
  | "global-search"
  | "study"
  | "manage"
  | "topics"
  | "communities"
  | "bookmarks"
  | "settings"
  | "gallery"
  | "calendar"
  | "vault"
  | "thread-detail";
type ProfileRow = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  status_message?: string | null;
};
type LocalDmMessage = DmMessage & {
  _optimistic?: "sending" | "failed";
};
type FriendRow = Friendship & { requester: ProfileRow; addressee: ProfileRow };
type ShareMode = "none" | "exam" | "wrong" | "timer" | "poll" | "mock" | "note" | "live";
type ListFilter = "all" | "dm" | "topic" | "unread" | "mention" | "archived";

function LocalImagePreview({ file, className }: { file: File; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const frame = window.requestAnimationFrame(() => setUrl(objectUrl));
    return () => {
      window.cancelAnimationFrame(frame);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);
  if (!url) return null;
  return <img src={url} alt="" className={className} />;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_FILES = 6;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const IMAGE_OPTIMIZE_THRESHOLD = 2 * 1024 * 1024;
const IMAGE_MAX_EDGE = 2560;

async function optimizeChatImage(file: File): Promise<File> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size < IMAGE_OPTIMIZE_THRESHOLD
  )
    return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.88),
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

type ActiveTimerState = {
  conversationId: string;
  title: string;
  label: string;
  endsAt: string;
};

type CurrentExamContext = {
  examId: string;
  subject: string;
  subjectLabel: string;
  year: string;
  questionNo: string;
  stem: string;
  href: string;
};

const ACTIVE_TIMER_STORAGE_KEY = "bomgichul.activeChatTimer";
const EXPANDED_STORAGE_KEY = "bomgichul.chatExpanded";
const DRAFT_STORAGE_KEY = "bomgichul.chatDrafts";
const PAGE_SIZE_MESSAGES = 50;

function readSavedDrafts(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeSavedDrafts(drafts: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(drafts).filter(([, v]) => v.trim().length > 0).slice(-40);
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* ignore */
  }
}

function MiniTimerPill({
  timer,
  onOpen,
  onDismiss,
}: {
  timer: ActiveTimerState;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const leftSec = Math.max(0, Math.floor((new Date(timer.endsAt).getTime() - now) / 1000));

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = Date.now();
      setNow(next);
      if (new Date(timer.endsAt).getTime() <= next) onDismiss();
    }, 1000);
    return () => window.clearInterval(id);
  }, [onDismiss, timer.endsAt]);

  if (leftSec <= 0) return null;
  const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
  const ss = String(leftSec % 60).padStart(2, "0");

  return (
    <div className="chat-mini-timer" role="status" aria-label="진행 중인 스터디 타이머">
      <button
        type="button"
        onClick={onOpen}
        className="chat-focus flex items-center gap-2 rounded-full pr-1"
      >
        <i className="chat-live-dot" aria-hidden="true" />
        <ChatGlyph name="timer" className="h-4 w-4 text-[var(--chat-accent)]" />
        <span className="chat-mini-timer__time">
          {mm}:{ss}
        </span>
        <span className="chat-mini-timer__label">{timer.label}</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="미니 타이머 닫기"
        className="chat-focus flex h-6 w-6 items-center justify-center rounded-full text-fog hover:bg-[var(--chat-surface-soft)] hover:text-ink"
      >
        <ChatGlyph name="close" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function TypingIndicatorPill({
  typingUsers,
}: {
  typingUsers: Record<string, { nickname: string; expiresAt: number }>;
}) {
  const [now, setNow] = useState(() => Date.now());
  const hasAny = Object.keys(typingUsers).length > 0;

  useEffect(() => {
    if (!hasAny) return;
    const id = window.setInterval(() => setNow(Date.now()), 900);
    return () => window.clearInterval(id);
  }, [hasAny]);

  const activeNames = Object.values(typingUsers)
    .filter((entry) => entry.expiresAt > now)
    .map((entry) => entry.nickname);

  if (!activeNames.length) return null;

  return (
    <div className="mb-2 flex items-center">
      <span className="chat-typing-indicator">
        <span className="chat-typing-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>{activeNames.slice(0, 2).join(", ")}님이 입력 중</span>
      </span>
    </div>
  );
}

function highlightMatchText(text: string, query?: string) {
  const q = query?.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="chat-search-mark">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function kstDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatKstDateDivider(iso: string): string {
  const targetKey = kstDayKey(iso);
  const todayKey = kstDayKey(new Date().toISOString());
  const yesterdayKey = kstDayKey(new Date(Date.now() - 86_400_000).toISOString());
  if (targetKey === todayKey) return "오늘";
  if (targetKey === yesterdayKey) return "어제";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return targetKey;
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

function classifyTopicRoom(room: {
  topic_key: string;
  posting_mode?: string | null;
}): "channel" | "public" | "license" {
  if (
    room.posting_mode === "admin_only" ||
    room.topic_key.startsWith("channel-") ||
    room.topic_key === "official"
  ) {
    return "channel";
  }
  if (
    ["admin-law", "police", "firefighter", "english", "gugeo", "history", "public"].some(
      (key) => room.topic_key.includes(key),
    )
  ) {
    return "public";
  }
  return "license";
}

function detectCurrentExamContext(): CurrentExamContext | null {
  if (typeof window === "undefined") return null;
  const path = window.location.pathname;
  const match = path.match(/^\/(?:([a-z0-9-]+)\/)?exam\/([^/]+)\/(\d{4})\/(\d+)(?:\/|$)/i);
  if (!match) return null;
  const [, trackSlug, subjectSlug, year, questionNo] = match;
  const matchedSubject = EXAM_SUBJECTS.find(
    (s) => s.value === subjectSlug || s.value === trackSlug,
  );
  const subjectLabel = matchedSubject?.label ?? decodeURIComponent(subjectSlug);
  const stemNode =
    document.querySelector("main fieldset legend, main fieldset p, main h1, main article p") ??
    document.querySelector("h1");
  const rawStem = (stemNode?.textContent ?? document.title ?? "").replace(/\s+/g, " ").trim();
  const stem = rawStem.slice(0, 180) || `${subjectLabel} ${year}년 ${questionNo}번`;
  return {
    examId: path,
    subject: subjectSlug,
    subjectLabel,
    year,
    questionNo,
    stem,
    href: path,
  };
}

function Avatar({
  nickname,
  url,
  size = "md",
  online = false,
  onOpen,
}: {
  nickname: string;
  url?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  online?: boolean;
  onOpen?: () => void;
}) {
  const safeUrl = normalizeAvatarUrl(url);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(
    safeUrl && !isBrokenAvatarUrl(safeUrl) && failedUrl !== safeUrl,
  );

  const sizeClass =
    size === "lg"
      ? "h-12 w-12 text-[16px]"
      : size === "sm"
        ? "h-8 w-8 text-[12px]"
        : size === "xs"
          ? "h-5 w-5 text-[9px]"
          : "h-10 w-10 text-[14px]";

  return (
    <span className="relative inline-flex shrink-0">
      <span
        onClick={(event) => {
          if (onOpen) {
            event.stopPropagation();
            onOpen();
          }
        }}
        onKeyDown={(event) => {
          if (onOpen && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            event.stopPropagation();
            onOpen();
          }
        }}
        role={onOpen ? "button" : undefined}
        aria-label={onOpen ? `${nickname} 프로필 보기` : undefined}
        tabIndex={onOpen ? 0 : undefined}
        title={onOpen ? `${nickname} 프로필` : undefined}
        className={`chat-avatar flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold ${onOpen ? "cursor-pointer transition-transform hover:scale-105" : ""} ${sizeClass}`}
        data-tone={(nickname.codePointAt(0) ?? 0) % 8}
      >
        {showImage ? (
          <img
            src={safeUrl!}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => {
              markBrokenAvatarUrl(safeUrl);
              setFailedUrl(safeUrl);
            }}
            onLoad={(event) => {
              if (event.currentTarget.naturalWidth === 0) {
                markBrokenAvatarUrl(safeUrl);
                setFailedUrl(safeUrl);
              }
            }}
            className="h-full w-full object-cover"
          />
        ) : (
          (nickname || "?").slice(0, 1).toUpperCase()
        )}
      </span>
      {online ? (
        <span className="chat-avatar-online" aria-hidden="true" />
      ) : null}
    </span>
  );
}

function messagePreview(message: DmConversationPreview["lastMessage"]): string {
  if (!message) return "대화를 시작해 보세요";
  return message.content || "사진 또는 동영상";
}

const MessageBubble = memo(function MessageBubble({
  message,
  isMine,
  readCount,
  unreadByCount = 0,
  readMembers,
  groupedWithPrev = false,
  groupedWithNext = false,
  highlighted = false,
  searchQuery,
  selectMode = false,
  selected = false,
  onToggleSelect,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onBookmark,
  onReport,
  onPollVote,
  onPin,
  onOpenThread,
  onRecordView,
  onForward,
  onQuote,
  onHashtag,
  onOpenMockMini,
  onJoinLive,
  onPreviewImage,
  onJumpToMessage,
  onRetry,
  onRemoveFailed,
  onOpenContextMenu,
}: {
  message: LocalDmMessage;
  isMine: boolean;
  readCount: number;
  unreadByCount?: number;
  readMembers?: Array<{ nickname: string; avatar_url?: string | null }>;
  groupedWithPrev?: boolean;
  groupedWithNext?: boolean;
  highlighted?: boolean;
  searchQuery?: string;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReact: (emoji: string) => void;
  onBookmark: () => void;
  onReport: () => void;
  onPollVote?: (key: string) => void;
  onPin?: () => void;
  onOpenThread?: () => void;
  onRecordView?: () => void;
  onForward?: () => void;
  onQuote?: () => void;
  onHashtag?: (tag: string) => void;
  onOpenMockMini?: (payload: MockInvitePayload) => void;
  onJoinLive?: () => void;
  onPreviewImage?: (src: string, name?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  onRetry?: () => void;
  onRemoveFailed?: () => void;
  onOpenContextMenu?: (event: React.MouseEvent) => void;
}) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const viewCount = message.views?.length ?? 0;
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const grouped = Object.entries(
    message.reactions.reduce<Record<string, number>>(
      (result, reaction) => ({
        ...result,
        [reaction.emoji]: (result[reaction.emoji] ?? 0) + 1,
      }),
      {},
    ),
  );

  useEffect(() => {
    if (!actionsOpen && !stickerOpen) return;

    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!actionMenuRef.current?.contains(event.target as Node)) {
        setActionsOpen(false);
        setStickerOpen(false);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [actionsOpen, stickerOpen]);

  const runAction = (action: () => void) => {
    setActionsOpen(false);
    action();
  };

  if (!message.deleted_at && message.message_kind === "system") {
    return (
      <div id={`dm-msg-${message.id}`} className="flex justify-center py-1">
        <SystemBubble content={message.content} payload={message.payload} />
      </div>
    );
  }

  const isRichCard =
    !message.deleted_at &&
    Boolean(
      (message.message_kind === "exam_card" && message.payload) ||
        (message.message_kind === "wrong_share" && message.payload) ||
        (message.message_kind === "timer" && message.payload) ||
        (message.message_kind === "poll" && message.payload) ||
        (message.message_kind === "mock_invite" && message.payload) ||
        (message.message_kind === "mock_result" && message.payload) ||
        message.message_kind === "checkin" ||
        (message.message_kind === "schedule_share" && message.payload) ||
        (message.message_kind === "reminder" && message.payload) ||
        (message.message_kind === "note_card" && message.payload) ||
        (message.message_kind === "live_session" && message.payload),
    );

  const isSilent = Boolean(
    message.payload &&
      typeof message.payload === "object" &&
      (message.payload as { silent?: boolean }).silent,
  );
  const isScheduledPending = Boolean(message.scheduled_for && !message.published_at);
  const linkPreview =
    !message.deleted_at && !isRichCard && message.content
      ? extractClientLinkPreview(message.content)
      : null;

  const groupCornerClass = !isRichCard
    ? `${groupedWithPrev ? "is-grouped-prev" : ""} ${groupedWithNext ? "is-grouped-next" : ""}`
    : "";

  const bubbleToneClass = isRichCard
    ? `chat-bubble--rich ${isMine ? "is-mine" : ""}`
    : isMine
      ? `chat-bubble--mine ${groupCornerClass}`
      : `chat-bubble--theirs ${groupCornerClass}`;

  const showFooterMeta =
    !groupedWithNext ||
    Boolean(onOpenThread) ||
    Boolean(message._optimistic) ||
    isScheduledPending ||
    Boolean(isMine && readMembers && readMembers.length > 0);

  const imageAttachments = message.attachments.filter(
    (att) => att.kind === "image" && Boolean(att.signed_url),
  );
  const otherAttachments = message.attachments.filter(
    (att) => !(att.kind === "image" && Boolean(att.signed_url)),
  );

  return (
    <div
      id={`dm-msg-${message.id}`}
      onClick={selectMode ? onToggleSelect : undefined}
      className={`group flex items-end gap-2 rounded-2xl transition-colors ${
        isMine ? "justify-end" : "justify-start"
      } ${groupedWithPrev ? "mt-1" : "mt-3.5 first:mt-0"} ${
        highlighted ? "chat-msg-highlighted" : ""
      } ${selectMode ? "cursor-pointer px-1.5 py-1 hover:bg-[var(--chat-accent-soft)]" : ""} ${
        selected ? "bg-[var(--chat-accent-soft)]" : ""
      }`}
    >
      {selectMode ? (
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect?.()}
          onClick={(e) => e.stopPropagation()}
          aria-label="메시지 선택"
          className="mb-3 h-4 w-4 shrink-0 accent-[var(--chat-accent)]"
        />
      ) : null}

      {!isMine ? (
        groupedWithNext ? (
          <div className="w-8 shrink-0" aria-hidden="true" />
        ) : (
          <div className={showFooterMeta ? "mb-5 shrink-0" : "shrink-0"}>
            <Avatar
              nickname={message.author.nickname}
              url={message.author.avatar_url}
              size="sm"
            />
          </div>
        )
      ) : null}

      <div className={`flex max-w-[82%] flex-col ${isMine ? "items-end" : "items-start"}`}>
        {!isMine && !groupedWithPrev ? (
          <span className="mb-1 ml-1 text-[11.5px] font-semibold text-smoke">
            {message.author.nickname}
          </span>
        ) : null}
        <div className="flex items-end gap-1.5">
          {isMine && !message.deleted_at && !message._optimistic && unreadByCount > 0 ? (
            <span className="chat-kakao-unread" title={`${unreadByCount}명 안 읽음`}>
              {unreadByCount}
            </span>
          ) : null}

          <div
            onDoubleClick={(event) => {
              if (message.deleted_at || selectMode || message._optimistic) return;
              const target = event.target as HTMLElement | null;
              if (target?.closest("a, button, input, textarea, video, audio")) return;
              onReact("❤️");
            }}
            onContextMenu={(event) => {
              if (message.deleted_at || message._optimistic || !onOpenContextMenu) return;
              onOpenContextMenu(event);
            }}
            className={`chat-bubble-enter overflow-hidden font-display chat-body ${bubbleToneClass} ${
              message._optimistic === "sending" ? "opacity-75" : ""
            } ${message._optimistic === "failed" ? "ring-2 ring-[var(--chat-danger)]" : ""}`}
          >
            {message.payload &&
            typeof message.payload === "object" &&
            (message.payload as { forwarded?: boolean }).forwarded ? (
              <p className={`mx-3 mt-2 text-[10.5px] font-semibold ${isMine && !isRichCard ? "text-white/80" : "text-[var(--chat-accent-strong)]"}`}>
                ↪ 전달된 메시지
              </p>
            ) : null}
            {message.payload &&
            typeof message.payload === "object" &&
            (message.payload as { quoted?: boolean }).quoted &&
            !(message.payload as { forwarded?: boolean }).forwarded ? (
              <p className={`mx-3 mt-2 text-[10.5px] font-semibold ${isMine && !isRichCard ? "text-white/80" : "text-[var(--chat-accent-strong)]"}`}>
                ❝ 인용
              </p>
            ) : null}
            {message.reply_to ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  if (message.reply_to?.id) onJumpToMessage?.(message.reply_to.id);
                }}
                className="chat-bubble-reply mx-2.5 mt-2.5 block w-[calc(100%-20px)] rounded-xl px-2.5 py-1.5 text-left text-[12px] transition hover:opacity-90"
              >
                <span className="line-clamp-2">↩ {message.reply_to.content || "첨부 메시지"}</span>
              </button>
            ) : null}
            {!message.deleted_at && message.message_kind === "exam_card" && message.payload ? (
              <div className="p-2">
                <ExamCardBubble
                  payload={message.payload as unknown as ExamCardPayload}
                  mine={isMine}
                  viewCount={viewCount}
                  repostCount={message.repostCount ?? 0}
                  onRecordView={onRecordView}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "wrong_share" && message.payload ? (
              <div className="p-2">
                <WrongShareBubble
                  payload={message.payload as unknown as WrongSharePayload}
                  mine={isMine}
                  viewCount={viewCount}
                  repostCount={message.repostCount ?? 0}
                  onRecordView={onRecordView}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "timer" && message.payload ? (
              <div className="p-2">
                <TimerBubble payload={message.payload as unknown as TimerPayload} />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "poll" && message.payload ? (
              <div className="p-2">
                <PollBubble
                  payload={message.payload as unknown as PollPayload}
                  myVote={(message.payload as { myVote?: string }).myVote ?? null}
                  tallies={(message.payload as { tallies?: Record<string, number> }).tallies ?? {}}
                  onVote={(key) => onPollVote?.(key)}
                  disabled={!onPollVote}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "mock_invite" && message.payload ? (
              <div className="p-2">
                <MockInviteBubble
                  payload={message.payload as unknown as MockInvitePayload}
                  mine={isMine}
                  onOpenMini={
                    onOpenMockMini
                      ? () =>
                          onOpenMockMini(
                            message.payload as unknown as MockInvitePayload,
                          )
                      : undefined
                  }
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "mock_result" && message.payload ? (
              <div className="p-2">
                <MockResultBubble
                  payload={message.payload as unknown as MockResultPayload}
                  mine={isMine}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "checkin" ? (
              <div className="p-2">
                <CheckinBubble
                  payload={(message.payload ?? {}) as CheckinPayload}
                  content={message.content}
                  mine={isMine}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "schedule_share" && message.payload ? (
              <div className="p-2">
                <ScheduleShareBubble
                  payload={message.payload as unknown as ScheduleSharePayload}
                  mine={isMine}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "reminder" && message.payload ? (
              <div className="p-2">
                <ReminderBubble payload={message.payload as unknown as ReminderPayload} />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "note_card" && message.payload ? (
              <div className="p-2">
                <NoteCardBubble
                  payload={message.payload as unknown as NoteCardPayload}
                  mine={isMine}
                />
              </div>
            ) : null}
            {!message.deleted_at && message.message_kind === "live_session" && message.payload ? (
              <div className="p-2">
                <LiveSessionBubble
                  payload={message.payload as unknown as LiveSessionPayload}
                  mine={isMine}
                  onJoin={onJoinLive}
                />
              </div>
            ) : null}
            {message.deleted_at ? (
              <p className="px-4 py-2.5 text-[13px] italic opacity-70">삭제된 메시지입니다.</p>
            ) : (
              <>
                {imageAttachments.length > 0 ? (
                  <div
                    className={`chat-album-grid ${
                      imageAttachments.length === 1
                        ? "is-single"
                        : imageAttachments.length === 3
                          ? "is-three"
                          : "is-multi"
                    }`}
                  >
                    {imageAttachments.map((attachment) => (
                      <button
                        key={attachment.id}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onPreviewImage?.(attachment.signed_url!, attachment.file_name);
                        }}
                        className="chat-album-item flex min-h-20 cursor-zoom-in items-center justify-center overflow-hidden bg-black/5"
                      >
                        <img
                          src={attachment.signed_url!}
                          alt={attachment.file_name}
                          className={`w-full ${
                            imageAttachments.length === 1
                              ? "h-auto max-h-72 object-contain"
                              : "h-36 object-cover"
                          } transition duration-200 hover:scale-[1.03]`}
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
                {otherAttachments.length > 0 ? (
                  <div className="space-y-1">
                    {otherAttachments.map((attachment) =>
                      attachment.kind === "video" && attachment.signed_url ? (
                        <video
                          key={attachment.id}
                          src={attachment.signed_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="max-h-72 w-full bg-black"
                        />
                      ) : attachment.kind === "audio" && attachment.signed_url ? (
                        <div key={attachment.id} className="p-2">
                          <ChatVoicePlayer
                            src={attachment.signed_url}
                            durationHint={attachment.duration_seconds}
                            seed={attachment.id}
                            mine={isMine && !isRichCard}
                          />
                        </div>
                      ) : attachment.signed_url ? (
                        <a
                          key={attachment.id}
                          href={attachment.signed_url}
                          target="_blank"
                          rel="noreferrer"
                          className="m-2 flex items-center gap-2.5 rounded-xl border border-current/15 bg-black/10 p-3"
                        >
                          <ChatGlyph name="note" className="h-5 w-5 shrink-0 opacity-85" />
                          <span className="min-w-0">
                            <b className="block truncate text-[12px]">{attachment.file_name}</b>
                            <small className="opacity-75">
                              {(attachment.file_size / 1024 / 1024).toFixed(1)}MB
                            </small>
                          </span>
                        </a>
                      ) : (
                        <div
                          key={attachment.id}
                          className="m-2 flex items-center gap-2 rounded-xl border border-current/15 bg-black/5 px-3 py-2 text-[12px] opacity-75"
                        >
                          <ChatGlyph name="image" className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {attachment.file_name || "첨부 파일을 불러올 수 없어요"}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                ) : null}
              </>
            )}

            {!message.deleted_at && message.content && message.message_kind !== "checkin" ? (
              <div className="px-3.5 py-2.5">
                <p className="whitespace-pre-wrap break-words leading-relaxed">
                  {tokenizeRichChatText(message.content).map((part, i) => {
                    if (part.type === "url") {
                      return (
                        <a
                          key={i}
                          href={part.href}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="underline decoration-current/50 underline-offset-2 hover:decoration-current"
                        >
                          {part.value}
                        </a>
                      );
                    }
                    if (part.type === "bold") {
                      return (
                        <strong key={i} className="font-bold">
                          {highlightMatchText(part.value, searchQuery)}
                        </strong>
                      );
                    }
                    if (part.type === "code") {
                      return (
                        <code key={i} className="chat-inline-code">
                          {part.value}
                        </code>
                      );
                    }
                    if (part.type === "mention") {
                      return (
                        <span key={i} className="chat-bubble-mention font-semibold">
                          {part.value}
                        </span>
                      );
                    }
                    if (part.type === "hashtag") {
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onHashtag?.(part.value);
                          }}
                          className="chat-bubble-mention mx-0.5 font-semibold underline-offset-2 hover:underline"
                        >
                          {part.value}
                        </button>
                      );
                    }
                    if (part.type === "spoiler") {
                      return <SpoilerChip key={i} text={part.value} />;
                    }
                    return <span key={i}>{highlightMatchText(part.value, searchQuery)}</span>;
                  })}
                </p>
                {linkPreview ? (
                  linkPreview.internal ? (
                    <Link
                      href={linkPreview.href}
                      onClick={(e) => e.stopPropagation()}
                      className={`chat-link-preview mt-2 ${isMine && !isRichCard ? "is-mine" : ""}`}
                    >
                      <span className="chat-link-preview__badge">{linkPreview.badge}</span>
                      <b className="chat-link-preview__title">{linkPreview.title}</b>
                      <small className="chat-link-preview__sub">{linkPreview.subtitle}</small>
                    </Link>
                  ) : (
                    <a
                      href={linkPreview.href}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className={`chat-link-preview mt-2 ${isMine && !isRichCard ? "is-mine" : ""}`}
                    >
                      <span className="chat-link-preview__badge">
                        <ChatGlyph name="externalLink" className="h-3 w-3" />
                        {linkPreview.badge}
                      </span>
                      <b className="chat-link-preview__title">{linkPreview.title}</b>
                      <small className="chat-link-preview__sub">{linkPreview.subtitle}</small>
                    </a>
                  )
                ) : null}
              </div>
            ) : null}
          </div>

          {!message.deleted_at && !selectMode && !message._optimistic ? (
            <div
              ref={actionMenuRef}
              className={`relative shrink-0 self-center ${isMine ? "order-first" : ""}`}
            >
              <div className={`chat-quick-bar ${actionsOpen || stickerOpen ? "is-open" : ""}`}>
                {(["👍", "🔥", "❤️"] as const).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onReact(emoji)}
                    aria-label={`${emoji} 공감`}
                    className="chat-quick-btn chat-quick-emoji chat-focus"
                  >
                    {emoji}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onReply}
                  aria-label="답장"
                  title="답장"
                  className="chat-quick-btn chat-quick-emoji chat-focus"
                >
                  <ChatGlyph name="reply" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActionsOpen((current) => !current)}
                  aria-label="메시지 메뉴"
                  aria-expanded={actionsOpen}
                  className="chat-quick-btn chat-focus"
                >
                  <ChatGlyph name="more" className="h-3.5 w-3.5" />
                </button>
              </div>
              {actionsOpen ? (
                <div
                  className={`chat-action-popover absolute bottom-10 z-50 flex w-max max-w-[calc(100vw-2rem)] items-center gap-0.5 whitespace-nowrap rounded-full p-1 ${isMine ? "right-0 sm:left-0 sm:right-auto" : "left-0 sm:right-0 sm:left-auto"}`}
                >
                  <button
                    type="button"
                    onClick={() => runAction(onReply)}
                    className="rounded-full px-2.5 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                  >
                    답장
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction(onBookmark)}
                    className="rounded-full px-2 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                    title="북마크"
                  >
                    {message.bookmarked ? "★" : "☆"}
                  </button>
                  {onForward ? (
                    <button
                      type="button"
                      onClick={() => runAction(onForward)}
                      className="rounded-full px-2 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                      title="전달"
                    >
                      전달
                    </button>
                  ) : null}
                  {onQuote ? (
                    <button
                      type="button"
                      onClick={() => runAction(onQuote)}
                      className="rounded-full px-2 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                      title="인용"
                    >
                      인용
                    </button>
                  ) : null}
                  {onPin ? (
                    <button
                      type="button"
                      onClick={() => runAction(onPin)}
                      className="rounded-full px-2 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                      title="고정"
                    >
                      고정
                    </button>
                  ) : null}
                  {STUDY_STICKERS.slice(0, 3).map((sticker) => (
                    <button
                      type="button"
                      key={sticker.emoji}
                      onClick={() => runAction(() => onReact(sticker.emoji))}
                      className="rounded-full px-1.5 py-1 text-xs hover:bg-[var(--chat-surface-soft)]"
                      aria-label={`${sticker.label} 스티커`}
                      title={sticker.label}
                    >
                      {sticker.emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setStickerOpen(true);
                      setActionsOpen(false);
                    }}
                    className="rounded-full px-2 py-1 text-[11px] font-semibold text-[var(--chat-accent-strong)] hover:bg-[var(--chat-accent-soft)]"
                  >
                    스티커
                  </button>
                  {!isMine ? (
                    <button
                      type="button"
                      onClick={() => runAction(onReport)}
                      className="rounded-full px-2 py-1 text-[11px] font-medium text-[var(--chat-danger)] hover:bg-[var(--chat-danger-soft)]"
                    >
                      신고
                    </button>
                  ) : null}
                  {isMine ? (
                    <>
                      <button
                        type="button"
                        onClick={() => runAction(onEdit)}
                        className="rounded-full px-2 py-1 text-[11px] font-medium text-smoke hover:bg-[var(--chat-surface-soft)] hover:text-ink"
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction(onDelete)}
                        className="rounded-full px-2 py-1 text-[11px] font-medium text-[var(--chat-danger)] hover:bg-[var(--chat-danger-soft)]"
                      >
                        삭제
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
              {stickerOpen ? (
                <div
                  className={`chat-action-popover absolute bottom-10 z-50 w-[228px] rounded-2xl p-2.5 ${isMine ? "right-0 sm:left-0 sm:right-auto" : "left-0 sm:right-0 sm:left-auto"}`}
                >
                  <p className="mb-1.5 px-1 text-[10.5px] font-semibold text-fog">학습 스티커</p>
                  <div className="grid grid-cols-3 gap-1">
                    {STUDY_STICKERS.map((sticker) => (
                      <button
                        key={sticker.emoji}
                        type="button"
                        onClick={() => {
                          setStickerOpen(false);
                          onReact(sticker.emoji);
                        }}
                        className="flex flex-col items-center rounded-xl px-1 py-2 hover:bg-[var(--chat-accent-soft)]"
                      >
                        <span className="text-lg">{sticker.emoji}</span>
                        <span className="mt-0.5 text-[10px] font-semibold text-smoke">
                          {sticker.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="mb-1 mt-2 px-1 text-[10.5px] font-semibold text-fog">일반</p>
                  <div className="flex flex-wrap gap-1">
                    {SOCIAL_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          setStickerOpen(false);
                          onReact(emoji);
                        }}
                        className="rounded-full px-2 py-1 text-sm hover:bg-[var(--chat-surface-soft)]"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {grouped.length ? (
          <div className={`mt-1.5 flex flex-wrap gap-1 ${isMine ? "justify-end" : "justify-start"}`}>
            {grouped.map(([emoji, count]) => {
              const label = stickerLabel(emoji);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReact(emoji)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--chat-border-strong)] bg-[var(--chat-surface)] px-2 py-0.5 text-[11px] font-semibold text-ink shadow-xs hover:border-[var(--chat-accent-ring)] hover:bg-[var(--chat-accent-soft)]"
                  title={label ?? emoji}
                >
                  <span>{emoji}</span>
                  {label ? <span className="text-smoke">{label}</span> : null}
                  <span className="text-[var(--chat-accent-strong)]">{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {showFooterMeta ? (
          <div className={`mt-1 flex flex-wrap items-center gap-2 px-1 ${isMine ? "justify-end" : "justify-start"}`}>
            {message._optimistic === "sending" ? (
              <span className="chat-msg-meta">전송 중…</span>
            ) : message._optimistic === "failed" ? (
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--chat-danger)]">
                전송 실패
                <button type="button" onClick={onRetry} className="underline">
                  재전송
                </button>
                <button type="button" onClick={onRemoveFailed} className="text-fog underline">
                  삭제
                </button>
              </span>
            ) : (
              <span className="chat-msg-meta">
                {isScheduledPending && message.scheduled_for
                  ? `⏰ 예약 ${formatKstChatTime(message.scheduled_for)}`
                  : formatKstChatTime(message.created_at)}
                {isSilent ? " · 무음" : ""}
                {message.edited_at ? " · 수정됨" : ""}
                {isMine && readCount > 0 && unreadByCount === 0 ? " · 읽음" : ""}
              </span>
            )}
            {onOpenThread ? (
              <button
                type="button"
                onClick={onOpenThread}
                className="text-[11px] font-semibold text-[var(--chat-accent-strong)] hover:underline"
              >
                스레드 보기
              </button>
            ) : null}
            {isMine && readMembers && readMembers.length > 0 ? (
              <div className="flex -space-x-1">
                {readMembers.slice(0, 5).map((m, i) => (
                  <span key={`${m.nickname}-${i}`} title={m.nickname} className="rounded-full ring-1 ring-[var(--chat-surface)]">
                    <Avatar nickname={m.nickname} url={m.avatar_url} size="xs" />
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
});

export function ChatWidget({
  user,
  initialConversations,
  forceOpen = false,
  openNonce = 0,
  mode = "widget",
  initialContact = null,
  onInitialContactHandled,
  onReady,
}: {
  user: ChatUser;
  initialConversations: DmConversationPreview[];
  forceOpen?: boolean;
  openNonce?: number;
  mode?: "widget" | "fullscreen";
  initialContact?: ProfileRow | null;
  onInitialContactHandled?: () => void;
  onReady?: () => void;
}) {
  const isFullscreen = mode === "fullscreen";
  const [open, setOpen] = useState(isFullscreen || forceOpen);
  const [{ current: view }, setNavigation] = useState<{ current: View; stack: View[] }>({
    current: "friends",
    stack: [],
  });
  const [friendSearchOpen, setFriendSearchOpen] = useState(false);
  const isRootTab = (value: View) =>
    value === "list" || value === "friends" || value === "topics" || value === "communities";
  const setView = useCallback((next: View) => {
    setNavigation((previous) => {
      if (previous.current === next) return previous;
      const stack =
        isRootTab(previous.current) && isRootTab(next)
          ? previous.stack
          : [...previous.stack, previous.current];
      return { current: next, stack };
    });
  }, []);
  const goBack = useCallback(() => {
    setNavigation(({ stack }) => ({
      current: stack.at(-1) ?? "list",
      stack: stack.slice(0, -1),
    }));
  }, []);
  const [conversations, setConversations] = useState(initialConversations);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [activeConversation, setActiveConversation] =
    useState<DmConversationPreview | null>(null);
  const [messages, setMessages] = useState<LocalDmMessage[]>([]);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [memberDirectory, setMemberDirectory] = useState<ProfileRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProfileRow[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<DmMessage | null>(null);
  const [messageSearch, setMessageSearch] = useState("");
  const [studyTitle, setStudyTitle] = useState("");
  const [studyKind, setStudyKind] = useState("notice");
  const [studyDueAt, setStudyDueAt] = useState("");
  const [studyPlace, setStudyPlace] = useState("");
  const [studyDdayDraft, setStudyDdayDraft] = useState("");
  const [studyGoalDraft, setStudyGoalDraft] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [preparingFiles, setPreparingFiles] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"info" | "success" | "error">("info");
  const [plusOpen, setPlusOpen] = useState(false);
  const [sheet, setSheet] = useState<
    | null
    | { type: "keywords"; value: string }
    | { type: "report"; message: DmMessage; reason: string; details: string }
    | { type: "checkin"; note: string }
    | { type: "edit"; message: DmMessage; value: string }
    | { type: "rename"; value: string }
    | { type: "slow"; value: string }
    | { type: "forward"; message: DmMessage }
    | { type: "bulk-forward"; messages: LocalDmMessage[] }
    | { type: "quote"; message: DmMessage; comment: string }
    | { type: "bookmark-folder"; message: DmMessage; folderId: string }
    | { type: "new-folder"; name: string }
    | { type: "schedule"; title: string; dueAt: string; place: string }
    | { type: "mock-mini"; subject: string; year: string; href: string }
  >(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const [showArchived] = useState(false);
  const [shareMode, setShareMode] = useState<ShareMode>("none");
  const [pollDueHours, setPollDueHours] = useState(24);
  const [pollCorrectKey, setPollCorrectKey] = useState<"O" | "X">("O");
  const [threadRoot, setThreadRoot] = useState<DmMessage | null>(null);
  const [pinnedBanner, setPinnedBanner] = useState<DmMessage | null>(null);
  const [pinnedList, setPinnedList] = useState<
    Array<{
      message_id: string;
      content: string;
      message_kind: string;
      pinned_at: string;
    }>
  >([]);
  const [pinnedListOpen, setPinnedListOpen] = useState(false);
  const [gichulHits, setGichulHits] = useState<
    Array<{
      examId: string;
      subject: string;
      year: number;
      questionNo: number;
      stem: string;
    }>
  >([]);
  const [gichulLoading, setGichulLoading] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [shareExamId, setShareExamId] = useState("");
  const [shareStem, setShareStem] = useState("");
  const [shareMeta, setShareMeta] = useState("");
  const [sharePick, setSharePick] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [liveTitle, setLiveTitle] = useState("");
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [pollQuestion, setPollQuestion] = useState("");
  const [bookmarkRows, setBookmarkRows] = useState<DmMessage[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<DmBookmarkFolder[]>([]);
  const [bookmarkFolderFilter, setBookmarkFolderFilter] = useState<string | "all" | "inbox">(
    "all",
  );
  const [communityScope, setCommunityScope] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [expanded, setExpanded] = useState(isFullscreen);
  const [isWideViewport, setIsWideViewport] = useState(isFullscreen);
  const [hubTab, setHubTab] = useState<"friends" | "list" | "topics">("friends");
  const [memberTotalCount, setMemberTotalCount] = useState<number | null>(null);
  const [memberLoadingMore, setMemberLoadingMore] = useState(false);
  const memberLoadingRef = useRef(false);
  const [topicFilter, setTopicFilter] = useState<"all" | "joined" | "channel" | "public" | "license">("all");
  const [topicSearch, setTopicSearch] = useState("");
  const [lightbox, setLightbox] = useState<{ items: Array<{ src: string; name?: string }>; index: number } | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [incomingWhileScrolled, setIncomingWhileScrolled] = useState(0);
  const [unreadAnchorId, setUnreadAnchorId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, { nickname: string; expiresAt: number }>>({});
  const [currentExamContext, setCurrentExamContext] = useState<CurrentExamContext | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(null);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draftsByRoom, setDraftsByRoom] = useState<Record<string, string>>({});
  const [inlineSearchOpen, setInlineSearchOpen] = useState(false);
  const [inlineSearchQuery, setInlineSearchQuery] = useState("");
  const [inlineSearchIdx, setInlineSearchIdx] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [sendMenuOpen, setSendMenuOpen] = useState(false);
  const [scheduledForInput, setScheduledForInput] = useState("");
  const [infoPanelOpen, setInfoPanelOpen] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; message: LocalDmMessage } | null>(null);
  const [incomingToast, setIncomingToast] = useState<{ conversationId: string; title: string; body: string } | null>(null);
  const [myStatusMessage, setMyStatusMessage] = useState("");
  const [editingMyStatus, setEditingMyStatus] = useState(false);
  const [myStatusDraft, setMyStatusDraft] = useState("");
  const roomCacheRef = useRef<Map<string, { messages: LocalDmMessage[]; hasMore: boolean }>>(new Map());
  const loadingOlderRef = useRef(false);
  const activeConvIdRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const presenceChannelRef = useRef<RealtimeChannel | null>(null);
  const threadChannelRef = useRef<RealtimeChannel | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastTypingSentRef = useRef(0);
  const pendingUnreadInfoRef = useRef<{ conversationId: string; unreadCount: number; lastReadAt: string | null } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const splitMode = (isFullscreen || expanded) && isWideViewport;
  const { prefs, save: savePrefs, bumpDailyDone } = useChatPrefs(user.id);
  const notify = useCallback((message: string, tone: "info" | "success" | "error" = "info") => {
    setToastTone(tone);
    setError(message);
  }, []);
  const persistActiveTimer = useCallback((next: ActiveTimerState | null) => {
    setActiveTimer(next);
    try {
      if (next) localStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(ACTIVE_TIMER_STORAGE_KEY);
    } catch {
      /* ignore storage errors */
    }
  }, []);
  const toggleExpanded = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(EXPANDED_STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const toggleSoundMute = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      setChatSoundMuted(next);
      return next;
    });
  }, []);
  const updateDraftForActiveRoom = useCallback(
    (nextValue: string | ((prev: string) => string)) => {
      setDraft((prev) => {
        const resolved = typeof nextValue === "function" ? nextValue(prev) : nextValue;
        const roomId = activeConvIdRef.current;
        if (roomId) {
          setDraftsByRoom((map) => {
            const nextMap = { ...map };
            if (resolved.trim()) nextMap[roomId] = resolved;
            else delete nextMap[roomId];
            writeSavedDrafts(nextMap);
            return nextMap;
          });
        }
        return resolved;
      });
    },
    [],
  );
  const jumpToMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`dm-msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "center",
    });
    setHighlightedMsgId(messageId);
    window.setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === messageId ? null : cur));
    }, 1500);
  }, []);

  useEffect(() => {
    activeConvIdRef.current = activeConversation?.id ?? null;
  }, [activeConversation?.id]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const sync = () => setIsWideViewport(mq.matches);
    const frame = window.requestAnimationFrame(() => {
      sync();
      setSoundMuted(isChatSoundMuted());
      setDraftsByRoom(readSavedDrafts());
      try {
        if (isFullscreen || localStorage.getItem(EXPANDED_STORAGE_KEY) === "1") setExpanded(true);
        const savedTimer = localStorage.getItem(ACTIVE_TIMER_STORAGE_KEY);
        if (savedTimer) {
          const parsed = JSON.parse(savedTimer) as ActiveTimerState;
          if (parsed?.endsAt && new Date(parsed.endsAt).getTime() > Date.now()) {
            setActiveTimer(parsed);
          } else {
            localStorage.removeItem(ACTIVE_TIMER_STORAGE_KEY);
          }
        }
      } catch {
        /* ignore */
      }
    });
    mq.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      mq.removeEventListener("change", sync);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!forceOpen && openNonce === 0) return;
    const frame = window.requestAnimationFrame(() => {
      setOpen(true);
      const draft = peekChatShareDraft();
      if (!draft) return;
      if (draft.mode === "mock_result") {
        try {
          sessionStorage.setItem(
            "bomgichul.pendingMockResult",
            JSON.stringify(draft),
          );
        } catch {
          /* ignore */
        }
        clearChatShareDraft();
        setView("list");
        notify("대화를 고른 뒤 모의고사 결과가 전송돼요.", "info");
        return;
      }
      setShareMode(draft.mode);
      setShareExamId(draft.examId);
      setShareStem(draft.stem);
      let meta = [draft.subject, draft.year, draft.questionNo]
        .filter(Boolean)
        .join("|");
      try {
        const extra = sessionStorage.getItem("bomgichul.chatShareMeta");
        if (extra) {
          meta = extra;
          sessionStorage.removeItem("bomgichul.chatShareMeta");
        }
      } catch {
        /* ignore */
      }
      setShareMeta(meta);
      try {
        const mode = sessionStorage.getItem("bomgichul.chatShareMode");
        if (mode === "mock") {
          setShareMode("mock");
          sessionStorage.removeItem("bomgichul.chatShareMode");
        }
      } catch {
        /* ignore */
      }
      if (draft.myPick) setSharePick(draft.myPick);
      setView("list");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [forceOpen, openNonce]);
  const { rooms: topicRooms, loading: topicsLoading, join: joinTopic } = useTopicRooms(
    open && (view === "topics" || view === "communities" || (splitMode && hubTab === "topics")),
  );

  const channelPostBlocked =
    activeConversation?.posting_mode === "admin_only" && !user.isAdmin;

  useEffect(() => {
    const query = parseGichulInlineQuery(draft);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (query === null) {
        setGichulHits([]);
        setGichulLoading(false);
        return;
      }
      void (async () => {
        setGichulLoading(true);
        try {
          const tokens = query.split(/\s+/).filter(Boolean);
          const yearToken = tokens.find((t) => /^\d{4}$/.test(t));
          const year = yearToken ? Number(yearToken) : NaN;
          const subjectToken = tokens.find(
            (t) =>
              EXAM_SUBJECTS.some(
                (s) =>
                  s.value === t ||
                  s.label === t ||
                  s.label.includes(t) ||
                  t.includes(s.label),
              ),
          );
          const subject =
            EXAM_SUBJECTS.find(
              (s) =>
                s.value === subjectToken ||
                s.label === subjectToken ||
                (subjectToken &&
                  (s.label.includes(subjectToken) ||
                    subjectToken.includes(s.label))),
            )?.value ?? "";
          const rest = tokens
            .filter((t) => t !== yearToken && t !== subjectToken)
            .join(" ")
            .toLowerCase();

          if (!subject || !Number.isFinite(year)) {
            setGichulHits([]);
            setGichulLoading(false);
            return;
          }

          const res = await fetch(
            `/api/chat/share-catalog?kind=questions&subject=${encodeURIComponent(subject)}&year=${year}`,
            { signal: controller.signal },
          );
          const data = (await res.json()) as {
            questions?: Array<{
              examId: string;
              subject: string;
              year: number;
              questionNo: number;
              stem: string;
            }>;
          };
          let hits = data.questions ?? [];
          if (rest) {
            hits = hits.filter(
              (q) =>
                String(q.questionNo).includes(rest) ||
                q.stem.toLowerCase().includes(rest),
            );
          }
          if (!controller.signal.aborted) setGichulHits(hits.slice(0, 12));
        } catch {
          if (!controller.signal.aborted) setGichulHits([]);
        } finally {
          if (!controller.signal.aborted) setGichulLoading(false);
        }
      })();
    }, query === null ? 0 : 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [draft]);

  const unreadTotal = useMemo(
    () => conversations.reduce((sum, item) => sum + item.unreadCount, 0),
    [conversations],
  );
  const visibleConversations = useMemo(() => {
    return conversations.filter((c) => {
      const archived = Boolean(c.archivedAt);
      if (listFilter === "archived") return archived;
      if (archived && !showArchived) return false;
      if (listFilter === "dm") return !c.isGroup && c.kind !== "topic";
      if (listFilter === "topic") return c.kind === "topic" || c.isGroup;
      if (listFilter === "unread") return c.unreadCount > 0;
      if (listFilter === "mention") return Boolean(c.mentionUnread);
      return true;
    });
  }, [conversations, listFilter, showArchived]);
  const acceptedFriends = useMemo(
    () => friends.filter((friend) => friend.status === "accepted"),
    [friends],
  );
  const threadRootId = threadRoot
    ? (threadRoot.thread_root_id ?? threadRoot.id)
    : null;
  const visibleMessages = useMemo(() => {
    if (view !== "thread-detail" || !threadRootId) return messages;
    return messages.filter(
      (m) =>
        m.id === threadRootId ||
        m.thread_root_id === threadRootId ||
        m.reply_to_id === threadRootId,
    );
  }, [view, threadRootId, messages]);
  const replyCountById = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of messages) {
      const root = m.thread_root_id ?? (m.reply_to_id && m.reply_to_id !== m.id ? m.reply_to_id : null);
      if (!root) continue;
      counts[root] = (counts[root] ?? 0) + 1;
    }
    return counts;
  }, [messages]);
  const incomingRequests = useMemo(
    () =>
      friends.filter(
        (friend) =>
          friend.status === "pending" && friend.addressee_id === user.id,
      ),
    [friends, user.id],
  );
  const friendProfile = useCallback(
    (friend: FriendRow) => {
      const other =
        friend.requester_id === user.id ? friend.addressee : friend.requester;
      return (
        other ?? {
          id:
            friend.requester_id === user.id
              ? friend.addressee_id
              : friend.requester_id,
          nickname: "알 수 없음",
          avatar_url: null,
        }
      );
    },
    [user.id],
  );
  const onlineById = useMemo(
    () => new Map(onlineUsers.map((item) => [item.user_id, item])),
    [onlineUsers],
  );
  const acceptedFriendIds = useMemo(
    () => new Set(acceptedFriends.map((friend) => friendProfile(friend).id)),
    [acceptedFriends, friendProfile],
  );
  const nonFriendMembers = useMemo(
    () =>
      memberDirectory
        .filter((profile) => !acceptedFriendIds.has(profile.id))
        .sort((a, b) => {
          const onlineDiff = (onlineById.has(b.id) ? 1 : 0) - (onlineById.has(a.id) ? 1 : 0);
          if (onlineDiff !== 0) return onlineDiff;
          return a.nickname.localeCompare(b.nickname, "ko");
        }),
    [memberDirectory, acceptedFriendIds, onlineById],
  );
  const allTopicRooms = useMemo(
    () =>
      topicRooms.length
        ? topicRooms
        : TOPIC_TEASERS.map((t) => ({
            id: t.key,
            title: `${t.label} 스터디방`,
            topic_key: t.key,
            topic_label: t.label,
            gate_subject: null,
            invite_code: null,
            member_count: 0,
            joined: false,
            posting_mode: null as string | null,
          })),
    [topicRooms],
  );
  const filteredTopicRooms = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return allTopicRooms
      .filter((room) => {
        if (topicFilter === "joined" && !room.joined) return false;
        if (
          topicFilter !== "all" &&
          topicFilter !== "joined" &&
          classifyTopicRoom(room) !== topicFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${room.topic_label ?? ""} ${room.title ?? ""} ${room.topic_key}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(b.joined) !== Boolean(a.joined)) return b.joined ? 1 : -1;
        return (b.member_count ?? 0) - (a.member_count ?? 0);
      });
  }, [allTopicRooms, topicFilter, topicSearch]);
  const activeMentionMatch = useMemo(() => {
    if (!activeConversation || draft.trimStart().startsWith("@기출")) return null;
    const match = draft.match(/(?:^|\s)@([^\s@]{0,20})$/u);
    if (!match) return null;
    const query = match[1].toLowerCase();
    const candidates = activeConversation.members
      .filter((member) => member.id !== user.id)
      .filter((member) => !query || member.nickname.toLowerCase().includes(query))
      .slice(0, 6);
    if (!candidates.length) return null;
    return { token: match[1], candidates };
  }, [activeConversation, draft, user.id]);
  const threadGalleryItems = useMemo(
    () =>
      visibleMessages.flatMap((m) =>
        m.deleted_at
          ? []
          : m.attachments
              .filter((att) => att.kind === "image" && Boolean(att.signed_url))
              .map((att) => ({ src: att.signed_url!, name: att.file_name })),
      ),
    [visibleMessages],
  );
  const inlineSearchMatches = useMemo(() => {
    const q = inlineSearchQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    return visibleMessages
      .filter((m) => !m.deleted_at && (m.content || "").toLowerCase().includes(q))
      .map((m) => m.id);
  }, [visibleMessages, inlineSearchQuery]);
  const onlineIdsSet = useMemo(() => new Set(onlineUsers.map((u) => u.user_id)), [onlineUsers]);
  const openLightboxForSrc = useCallback(
    (src: string, name?: string) => {
      const idx = threadGalleryItems.findIndex((item) => item.src === src);
      if (idx >= 0) setLightbox({ items: threadGalleryItems, index: idx });
      else setLightbox({ items: [{ src, name }], index: 0 });
    },
    [threadGalleryItems],
  );
  const scrollToBottom = useCallback(() => {
    setIncomingWhileScrolled(0);
    setShowScrollDown(false);
    isNearBottomRef.current = true;
    messagesEndRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data: memberships } = await supabase
      .from("dm_conversation_members")
      .select("conversation_id,last_read_at,pinned_at,archived_at,muted_until")
      .eq("user_id", user.id);
    if (!memberships?.length) {
      setConversations([]);
      return;
    }
    const ids = memberships.map((item) => item.conversation_id);
    const lastRead = Object.fromEntries(
      memberships.map((item) => [item.conversation_id, item.last_read_at]),
    );
    const pinnedById = Object.fromEntries(memberships.map((item) => [item.conversation_id, item.pinned_at]));
    const archivedById = Object.fromEntries(memberships.map((item) => [item.conversation_id, item.archived_at]));
    const mutedById = Object.fromEntries(memberships.map((item) => [item.conversation_id, item.muted_until]));
    const [memberResult, messageResult, conversationResult] = await Promise.all(
      [
        supabase
          .from("dm_conversation_members")
          .select(
            "conversation_id,user_id,role,last_read_at,profiles:user_id(id,nickname,avatar_url)",
          )
          .in("conversation_id", ids),
        supabase
          .from("dm_messages")
          .select("id,conversation_id,sender_id,content,created_at,mention_user_ids,message_kind,scheduled_for,published_at")
          .in("conversation_id", ids)
          .or(
            `scheduled_for.is.null,published_at.not.is.null,and(sender_id.eq.${user.id},published_at.is.null,scheduled_for.not.is.null)`,
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("dm_conversations")
          .select(
            "id,title,is_group,is_self,avatar_url,updated_at,pinned_message_id,slow_mode_seconds,study_dday,study_goal,kind,topic_key,topic_label,invite_code,posting_mode",
          )
          .in("id", ids),
      ],
    );
    const memberRows = memberResult.error
      ? (
          await supabase
            .from("dm_conversation_members")
            .select(
              "conversation_id,user_id,last_read_at,profiles:user_id(id,nickname,avatar_url)",
            )
            .in("conversation_id", ids)
        ).data?.map((row) => ({ ...row, role: "member" }))
      : memberResult.data;
    const messageRows = messageResult.data;
    const conversationRows = conversationResult.error
      ? (
          await supabase
            .from("dm_conversations")
            .select("id,updated_at")
            .in("id", ids)
        ).data?.map((row) => ({
          ...row,
          title: null,
          is_group: false,
          is_self: false,
          avatar_url: null,
          pinned_message_id: null,
          slow_mode_seconds: 0,
          study_dday: null,
          study_goal: null,
          kind: null,
          topic_key: null,
          topic_label: null,
          invite_code: null,
          posting_mode: null,
        }))
      : conversationResult.data;
    if (!conversationRows) return;
    const lastByConversation = new Map<
      string,
      NonNullable<DmConversationPreview["lastMessage"]>
    >();
    for (const row of messageRows ?? [])
      if (!lastByConversation.has(row.conversation_id))
        lastByConversation.set(row.conversation_id, row);
    const next = (conversationRows ?? [])
      .map((row): DmConversationPreview | null => {
        const members: ChatMember[] = (memberRows ?? [])
          .filter((item) => item.conversation_id === row.id)
          .map((item) => {
            const profile = Array.isArray(item.profiles)
              ? item.profiles[0]
              : item.profiles;
            return {
              id: item.user_id,
              nickname: profile?.nickname ?? "익명",
              avatar_url: profile?.avatar_url ?? null,
              role: item.role as ChatMember["role"],
              last_read_at: item.last_read_at,
            };
          });
        const other = members.find((member) => member.id !== user.id) ?? null;
        if (!row.is_group && !row.is_self && !other) return null;
        const last = lastByConversation.get(row.id) ?? null;
        const mentionUnread = Boolean(
          last &&
            last.sender_id !== user.id &&
            last.created_at > (lastRead[row.id] ?? "") &&
            Array.isArray(last.mention_user_ids) &&
            last.mention_user_ids.includes(user.id),
        );
        return {
          id: row.id,
          title: row.is_self ? "나와의 채팅" : row.is_group
            ? row.title || "그룹 채팅"
            : other?.nickname || "대화",
          isGroup: Boolean(row.is_group),
          avatar_url: row.avatar_url ?? other?.avatar_url ?? null,
          members,
          otherUser: other,
          isSelf: Boolean(row.is_self),
          pinnedAt: pinnedById[row.id] ?? null,
          archivedAt: archivedById[row.id] ?? null,
          mutedUntil: mutedById[row.id] ?? null,
          kind: (row.kind as DmConversationPreview["kind"]) ?? (row.is_self ? "self" : row.is_group ? "group" : "dm"),
          topicKey: row.topic_key ?? null,
          topicLabel: row.topic_label ?? null,
          inviteCode: row.invite_code ?? null,
          lastMessage: last,
          unreadCount:
            last &&
            last.sender_id !== user.id &&
            last.created_at > (lastRead[row.id] ?? "")
              ? 1
              : 0,
          mentionUnread,
          updatedAt: row.updated_at ?? last?.created_at ?? "",
          pinned_message_id: row.pinned_message_id,
          slow_mode_seconds: row.slow_mode_seconds,
          study_dday: row.study_dday,
          study_goal: row.study_goal,
          posting_mode:
            (row as { posting_mode?: "open" | "admin_only" | null }).posting_mode ??
            null,
        };
      })
      .filter((item): item is DmConversationPreview => Boolean(item))
      .sort((a, b) => (b.pinnedAt ? 1 : 0) - (a.pinnedAt ? 1 : 0) || b.updatedAt.localeCompare(a.updatedAt));
    setConversations(next);
    setActiveConversation((current) =>
      current ? (next.find((item) => item.id === current.id) ?? current) : null,
    );
  }, [user.id]);

  const refreshFriends = useCallback(async () => {
    const supabase = createClient();
    const [{ data, error: friendError }, { data: myProfile }] = await Promise.all([
      supabase
        .from("friendships")
        .select(
          "id,requester_id,addressee_id,status,created_at,accepted_at,requester:requester_id(id,nickname,avatar_url,status_message),addressee:addressee_id(id,nickname,avatar_url,status_message)",
        )
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("status_message").eq("id", user.id).maybeSingle(),
    ]);
    if (myProfile) {
      const msg = (myProfile as { status_message?: string | null }).status_message ?? "";
      setMyStatusMessage(msg);
      setMyStatusDraft(msg);
    }
    if (friendError) {
      setError(friendError.message);
      return;
    }
    setFriends(
      (data ?? []).map((row) => ({
        ...row,
        requester: (Array.isArray(row.requester)
          ? row.requester[0]
          : row.requester) as ProfileRow,
        addressee: (Array.isArray(row.addressee)
          ? row.addressee[0]
          : row.addressee) as ProfileRow,
      })) as FriendRow[],
    );
  }, [user.id]);

  const saveMyStatusMessage = async () => {
    const trimmed = myStatusDraft.trim().slice(0, 80);
    setMyStatusMessage(trimmed);
    setEditingMyStatus(false);
    const { error: statusErr } = await createClient()
      .from("profiles")
      .update({ status_message: trimmed || null })
      .eq("id", user.id);
    if (statusErr) notify(statusErr.message, "error");
    else notify("상태 메시지를 저장했어요.", "success");
  };

  const loadPinnedList = useCallback(async (conversationId: string) => {
    const { data, error: pinListError } = await createClient().rpc(
      "list_dm_pinned_messages",
      { p_conversation_id: conversationId },
    );
    if (pinListError) {
      setPinnedList([]);
      return;
    }
    setPinnedList(
      ((data ?? []) as Array<{
        message_id: string;
        content: string;
        message_kind: string;
        pinned_at: string;
      }>).map((row) => ({
        message_id: row.message_id,
        content: row.content,
        message_kind: row.message_kind,
        pinned_at: row.pinned_at,
      })),
    );
  }, []);

  const MESSAGE_SELECT_FIELDS =
    "id,conversation_id,sender_id,content,reply_to_id,thread_root_id,edited_at,deleted_at,created_at,message_kind,payload,scheduled_for,published_at,mention_user_ids,profiles:sender_id(nickname,avatar_url),dm_message_attachments(*),dm_message_reactions(*),dm_message_views(user_id,created_at)";

  const hydrateMessageRows = useCallback(
    async (
      rawRows: Array<Record<string, unknown>>,
      referenceMessages: LocalDmMessage[] = [],
    ): Promise<LocalDmMessage[]> => {
      const supabase = createClient();
      const mapped: LocalDmMessage[] = rawRows
        .map((row) => {
          const profilesField = row.profiles as
            | { nickname?: string; avatar_url?: string | null }
            | Array<{ nickname?: string; avatar_url?: string | null }>
            | null
            | undefined;
          const profile = Array.isArray(profilesField)
            ? profilesField[0]
            : profilesField;
          return {
            id: row.id as string,
            conversation_id: row.conversation_id as string,
            sender_id: row.sender_id as string,
            content: (row.content as string) ?? "",
            reply_to_id: (row.reply_to_id as string | null) ?? null,
            reply_to: null,
            edited_at: (row.edited_at as string | null) ?? null,
            deleted_at: (row.deleted_at as string | null) ?? null,
            created_at: row.created_at as string,
            author: {
              nickname: profile?.nickname ?? "익명",
              avatar_url: profile?.avatar_url ?? null,
            },
            attachments: ((row.dm_message_attachments as DmAttachment[] | undefined) ?? []),
            reactions: ((row.dm_message_reactions as DmMessage["reactions"] | undefined) ?? []),
            views: (
              (row.dm_message_views as Array<{ user_id: string; created_at?: string }> | undefined) ??
              []
            ).map((v) => ({
              message_id: row.id as string,
              user_id: v.user_id,
              created_at: v.created_at,
            })),
            message_kind:
              (row.message_kind as DmMessage["message_kind"] | undefined) ?? "text",
            payload: ((row.payload as Record<string, unknown> | undefined) ?? {}),
            scheduled_for: (row.scheduled_for as string | null | undefined) ?? null,
            published_at: (row.published_at as string | null | undefined) ?? null,
            mention_user_ids: (row.mention_user_ids as string[] | undefined) ?? [],
            thread_root_id: (row.thread_root_id as string | null | undefined) ?? null,
          };
        })
        .filter((message) => {
          if (!message.scheduled_for || message.published_at) return true;
          return message.sender_id === user.id;
        });

      const messageIds = mapped.map((m) => m.id);
      if (messageIds.length) {
        const shareIds = mapped
          .filter(
            (m) =>
              m.message_kind === "exam_card" || m.message_kind === "wrong_share",
          )
          .map((m) => m.id);
        const allAttachments = mapped.flatMap((message) => message.attachments);

        const [marksRes, repsRes, signedRes] = await Promise.all([
          supabase
            .from("dm_message_bookmarks")
            .select("message_id,folder_id")
            .eq("user_id", user.id)
            .in("message_id", messageIds),
          shareIds.length
            ? supabase
                .from("dm_message_reposts")
                .select("source_message_id")
                .in("source_message_id", shareIds)
            : Promise.resolve({ data: null }),
          allAttachments.length
            ? supabase.storage
                .from("chat-media")
                .createSignedUrls(
                  allAttachments.map((item) => item.file_path),
                  3600,
                )
            : Promise.resolve({ data: null }),
        ]);

        const marked = new Map(
          (marksRes.data ?? []).map((m) => [
            m.message_id as string,
            (m as { folder_id?: string | null }).folder_id ?? null,
          ]),
        );
        for (const message of mapped) {
          message.bookmarked = marked.has(message.id);
          message.bookmark_folder_id = marked.get(message.id) ?? null;
        }

        if (repsRes.data) {
          const counts: Record<string, number> = {};
          for (const row of repsRes.data) {
            const id = row.source_message_id as string;
            counts[id] = (counts[id] ?? 0) + 1;
          }
          for (const message of mapped) {
            if (counts[message.id]) message.repostCount = counts[message.id];
          }
        }

        if (signedRes.data) {
          const urls = Object.fromEntries(
            signedRes.data.map((item) => [item.path, item.signedUrl]),
          );
          for (const message of mapped) {
            message.attachments = message.attachments.map((item) => ({
              ...item,
              signed_url: urls[item.file_path],
            }));
          }
        }
      }

      const lookupPool = [...referenceMessages, ...mapped];
      for (const message of mapped) {
        if (message.reply_to_id) {
          message.reply_to =
            lookupPool.find((item) => item.id === message.reply_to_id) ?? null;
        }
      }
      return mapped;
    },
    [user.id],
  );

  const loadMessages = useCallback(
    async (
      conversationId: string,
      options?: { preserveScroll?: boolean; silent?: boolean },
    ) => {
      if (!options?.preserveScroll && !options?.silent) setLoading(true);
      setError(null);
      const supabase = createClient();
      let { data, error: fetchError } = await supabase
        .from("dm_messages")
        .select(MESSAGE_SELECT_FIELDS)
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE_MESSAGES);
      if (fetchError) {
        const fallback = await supabase
          .from("dm_messages")
          .select(
            "id,conversation_id,sender_id,content,created_at,profiles:sender_id(nickname,avatar_url)",
          )
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(PAGE_SIZE_MESSAGES);
        data =
          fallback.data?.map((row) => ({
            ...row,
            dm_message_attachments: [],
            dm_message_reactions: [],
            dm_message_views: [],
            reply_to_id: null,
            edited_at: null,
            deleted_at: null,
            message_kind: "text",
            payload: {},
            scheduled_for: null,
            published_at: row.created_at,
            mention_user_ids: [],
            thread_root_id: null,
          })) ?? null;
        fetchError = fallback.error;
      }
      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }
      const rawDesc = (data ?? []) as unknown as Array<Record<string, unknown>>;
      const hasMore = rawDesc.length >= PAGE_SIZE_MESSAGES;
      const mapped = await hydrateMessageRows([...rawDesc].reverse());
      roomCacheRef.current.set(conversationId, { messages: mapped, hasMore });

      if (activeConvIdRef.current !== conversationId) {
        setLoading(false);
        return;
      }

      setMessages(mapped);
      setHasOlderMessages(hasMore);

      const pendingUnread = pendingUnreadInfoRef.current;
      if (pendingUnread && pendingUnread.conversationId === conversationId) {
        pendingUnreadInfoRef.current = null;
        if (pendingUnread.unreadCount > 0) {
          const incoming = mapped.filter(
            (m) => !m.deleted_at && m.sender_id !== user.id && m.message_kind !== "system",
          );
          const firstUnread = pendingUnread.lastReadAt
            ? incoming.find((m) => m.created_at > pendingUnread.lastReadAt!)
            : incoming[Math.max(0, incoming.length - pendingUnread.unreadCount)];
          setUnreadAnchorId(firstUnread?.id ?? null);
        } else {
          setUnreadAnchorId(null);
        }
      }
      const runningTimerMsg = [...mapped].reverse().find((m) => {
        if (m.deleted_at) return false;
        if (m.message_kind !== "timer" && m.message_kind !== "live_session") return false;
        const p = m.payload as { endsAt?: string; ended?: boolean; status?: string } | undefined;
        return Boolean(
          p?.endsAt &&
            !p.ended &&
            p.status !== "ended" &&
            new Date(p.endsAt).getTime() > Date.now(),
        );
      });
      if (runningTimerMsg) {
        const p = runningTimerMsg.payload as {
          endsAt: string;
          label?: string;
          title?: string;
          minutes?: number;
        };
        persistActiveTimer({
          conversationId,
          title: activeConversation?.title ?? "스터디방",
          label: p.title || p.label || `${p.minutes ?? 25}분 집중`,
          endsAt: p.endsAt,
        });
      }
      setActiveConversation((current) => {
        if (current?.id === conversationId && current.pinned_message_id) {
          const pinned = mapped.find((m) => m.id === current.pinned_message_id) ?? null;
          setPinnedBanner(pinned);
        }
        return current;
      });
      void loadPinnedList(conversationId);
      setLoading(false);
      await supabase.rpc("mark_dm_conversation_read", {
        p_conversation_id: conversationId,
      });
      setConversations((items) =>
        items.map((item) =>
          item.id === conversationId ? { ...item, unreadCount: 0, mentionUnread: false } : item,
        ),
      );
      if (!options?.preserveScroll || isNearBottomRef.current) {
        setTimeout(scrollToBottom, 40);
      }
    },
    [
      activeConversation?.title,
      hydrateMessageRows,
      loadPinnedList,
      persistActiveTimer,
      scrollToBottom,
      user.id,
    ],
  );

  const loadOlderMessages = useCallback(async () => {
    if (loadingOlderRef.current || !activeConversation || !hasOlderMessages) return;
    const oldest = messages.find((m) => !m._optimistic)?.created_at;
    if (!oldest) return;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    const convId = activeConversation.id;
    const scrollEl = threadScrollRef.current;
    const prevHeight = scrollEl?.scrollHeight ?? 0;
    const prevTop = scrollEl?.scrollTop ?? 0;
    try {
      const supabase = createClient();
      const { data, error: olderErr } = await supabase
        .from("dm_messages")
        .select(MESSAGE_SELECT_FIELDS)
        .eq("conversation_id", convId)
        .lt("created_at", oldest)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE_MESSAGES);
      if (olderErr) {
        notify(olderErr.message, "error");
        return;
      }
      const rawDesc = (data ?? []) as unknown as Array<Record<string, unknown>>;
      const more = rawDesc.length >= PAGE_SIZE_MESSAGES;
      const olderHydrated = await hydrateMessageRows([...rawDesc].reverse(), messages);
      if (activeConvIdRef.current !== convId) return;
      setHasOlderMessages(more);
      if (olderHydrated.length > 0) {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const merged = [
            ...olderHydrated.filter((m) => !seen.has(m.id)),
            ...prev,
          ];
          roomCacheRef.current.set(convId, { messages: merged, hasMore: more });
          return merged;
        });
        window.requestAnimationFrame(() => {
          const el = threadScrollRef.current;
          if (!el) return;
          el.scrollTop = el.scrollHeight - prevHeight + prevTop;
        });
      }
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [activeConversation, hasOlderMessages, hydrateMessageRows, messages, notify]);

  const fetchSingleMessage = useCallback(
    async (conversationId: string, messageId: string, replaceTempId?: string) => {
      const supabase = createClient();
      const { data } = await supabase
        .from("dm_messages")
        .select(MESSAGE_SELECT_FIELDS)
        .eq("id", messageId)
        .maybeSingle();
      if (!data) return null;
      const hydratedList = await hydrateMessageRows(
        [data as unknown as Record<string, unknown>],
        roomCacheRef.current.get(conversationId)?.messages ?? [],
      );
      const hydrated = hydratedList[0];
      if (!hydrated) return null;

      const patchList = (prev: LocalDmMessage[]): LocalDmMessage[] => {
        const cleaned = replaceTempId
          ? prev.filter((item) => item.id !== replaceTempId)
          : prev;
        const idx = cleaned.findIndex((item) => item.id === hydrated.id);
        if (idx >= 0) {
          const copy = [...cleaned];
          copy[idx] = hydrated;
          return copy;
        }
        return [...cleaned, hydrated];
      };

      const cached = roomCacheRef.current.get(conversationId);
      if (cached) {
        roomCacheRef.current.set(conversationId, {
          ...cached,
          messages: patchList(cached.messages),
        });
      }
      if (activeConvIdRef.current === conversationId) {
        setMessages((prev) => patchList(prev));
      }
      return hydrated;
    },
    [hydrateMessageRows],
  );

  const openThread = useCallback(
    async (conversation: DmConversationPreview) => {
      activeConvIdRef.current = conversation.id;
      const myMember = conversation.members.find((m) => m.id === user.id);
      pendingUnreadInfoRef.current = {
        conversationId: conversation.id,
        unreadCount: conversation.unreadCount,
        lastReadAt: myMember?.last_read_at ?? null,
      };
      setUnreadAnchorId(null);
      setIncomingWhileScrolled(0);
      setShowScrollDown(false);
      setTypingUsers({});
      setInlineSearchOpen(false);
      setInlineSearchQuery("");
      setInlineSearchIdx(0);
      setSelectMode(false);
      setSelectedMsgIds([]);
      setContextMenu(null);
      setEmojiPickerOpen(false);
      setSendMenuOpen(false);
      setScheduledForInput("");
      isNearBottomRef.current = true;
      setActiveConversation(conversation);
      setView("thread");
      setPinnedBanner(null);
      setPinnedListOpen(false);

      // Restore per-room saved draft
      const savedDrafts = readSavedDrafts();
      setDraft(savedDrafts[conversation.id] ?? "");

      // 0ms instant switch from in-memory cache
      const cached = roomCacheRef.current.get(conversation.id);
      if (cached) {
        setMessages(cached.messages);
        setHasOlderMessages(cached.hasMore);
        setLoading(false);
        setTimeout(scrollToBottom, 20);
        void loadMessages(conversation.id, { silent: true, preserveScroll: true });
      } else {
        setMessages([]);
        setHasOlderMessages(false);
        await loadMessages(conversation.id);
      }
      void loadPinnedList(conversation.id);
      try {
        const raw = sessionStorage.getItem("bomgichul.pendingMockResult");
        if (raw) {
          sessionStorage.removeItem("bomgichul.pendingMockResult");
          const result = JSON.parse(raw) as {
            subject: string;
            subjectLabel?: string;
            year: string | number;
            total: number;
            correct: number;
            elapsedSec?: number;
            href?: string;
          };
          const { data: insertedMock, error: insertError } = await createClient()
            .from("dm_messages")
            .insert({
              conversation_id: conversation.id,
              sender_id: user.id,
              content: `모의고사 결과 ${result.correct}/${result.total}`,
              message_kind: "mock_result",
              payload: {
                subject: result.subject,
                subjectLabel: result.subjectLabel,
                year: result.year,
                total: result.total,
                correct: result.correct,
                elapsedSec: result.elapsedSec,
                href: result.href,
              },
              published_at: new Date().toISOString(),
              mention_user_ids: [],
            })
            .select("id")
            .single();
          if (insertError) notify(insertError.message, "error");
          else {
            notify("모의고사 결과를 공유했어요.", "success");
            if (insertedMock?.id) {
              await fetchSingleMessage(conversation.id, insertedMock.id as string);
            }
          }
        }
      } catch {
        /* ignore */
      }
    },
    [fetchSingleMessage, loadMessages, loadPinnedList, notify, scrollToBottom, user.id],
  );

  const startDirectChat = useCallback(
    async (other: ProfileRow) => {
      setError(null);
      const { data, error: rpcError } = await createClient().rpc(
        "get_or_create_dm_conversation",
        { other_user_id: other.id },
      );
      if (rpcError || !data) {
        setError(rpcError?.message ?? "대화를 시작할 수 없습니다.");
        return;
      }
      await refreshConversations();
      const conversation =
        conversations.find((item) => item.id === data) ??
        ({
          id: data as string,
          title: other.nickname,
          isGroup: false,
          avatar_url: other.avatar_url,
          members: [
            { ...user, role: "member" },
            { ...other, role: "member" },
          ],
          otherUser: other,
          lastMessage: null,
          unreadCount: 0,
          updatedAt: "",
        } as DmConversationPreview);
      await openThread(conversation);
    },
    [conversations, openThread, refreshConversations, user],
  );

  const handledInitialContactRef = useRef<string | null>(null);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    if (!initialContact?.id || initialContact.id === user.id) return;
    if (handledInitialContactRef.current === initialContact.id) return;
    handledInitialContactRef.current = initialContact.id;
    setOpen(true);
    void startDirectChat(initialContact)
      .catch(() => setError("대화를 열지 못했습니다. 잠시 후 다시 시도해 주세요."))
      .finally(() => {
        handledInitialContactRef.current = null;
        onInitialContactHandled?.();
      });
  }, [initialContact, onInitialContactHandled, startDirectChat, user.id]);

  useEffect(() => {
    function contact(event: Event) {
      const { detail } = event as CustomEvent<ProfileRow>;
      if (!detail?.id || detail.id === user.id) return;
      event.preventDefault();
      setOpen(true);
      void startDirectChat(detail).catch(() => setError("대화를 열지 못했습니다. 잠시 후 다시 시도해 주세요."));
    }
    window.addEventListener("bomgichul:contact-support", contact);
    return () => window.removeEventListener("bomgichul:contact-support", contact);
  }, [startDirectChat, user.id]);

  const openSelfChat = async () => {
    setError(null);
    const { data, error: rpcError } = await createClient().rpc("get_or_create_self_conversation");
    if (rpcError || !data) { setError(rpcError?.message ?? "나와의 채팅을 열 수 없습니다."); return; }
    await refreshConversations();
    const conversation = conversations.find((item) => item.id === data) ?? ({ id:data as string,title:"나와의 채팅",isGroup:false,isSelf:true,avatar_url:user.avatar_url,members:[{...user,role:"owner"}],otherUser:null,lastMessage:null,unreadCount:0,updatedAt:"",pinnedAt:null } as DmConversationPreview);
    await openThread(conversation);
  };

  const toggleConversationPin = async (conversation: DmConversationPreview) => {
    const nextPinnedAt = conversation.pinnedAt ? null : new Date().toISOString();
    const { error: pinError } = await createClient().rpc("set_dm_conversation_pin", { p_conversation_id: conversation.id, p_pinned: !conversation.pinnedAt });
    if (pinError) setError(pinError.message); else setConversations((items) => items.map((item) => item.id === conversation.id ? {...item,pinnedAt:nextPinnedAt} : item).sort((a,b)=>(b.pinnedAt?1:0)-(a.pinnedAt?1:0)||b.updatedAt.localeCompare(a.updatedAt)));
  };

  const toggleArchive = async (conversation: DmConversationPreview) => {
    const next = !conversation.archivedAt;
    const { error: archiveError } = await createClient().rpc("set_dm_conversation_archived", {
      p_conversation_id: conversation.id,
      p_archived: next,
    });
    if (archiveError) setError(archiveError.message);
    else {
      const archivedAt = next ? new Date().toISOString() : null;
      setConversations((items) =>
        items.map((item) =>
          item.id === conversation.id ? { ...item, archivedAt } : item,
        ),
      );
      setActiveConversation((current) =>
        current?.id === conversation.id ? { ...current, archivedAt } : current,
      );
    }
  };

  const toggleMute = async (conversation: DmConversationPreview) => {
    const muted = Boolean(conversation.mutedUntil && new Date(conversation.mutedUntil).getTime() > Date.now());
    const { error: muteError } = await createClient().rpc("set_dm_conversation_muted", {
      p_conversation_id: conversation.id,
      p_muted: !muted,
    });
    if (muteError) setError(muteError.message);
    else {
      const mutedUntil = !muted
        ? new Date(Date.now() + 1000 * 60 * 60 * 24 * 365 * 100).toISOString()
        : null;
      setConversations((items) =>
        items.map((item) =>
          item.id === conversation.id ? { ...item, mutedUntil } : item,
        ),
      );
      setActiveConversation((current) =>
        current?.id === conversation.id ? { ...current, mutedUntil } : current,
      );
    }
  };

  const toggleBookmark = async (message: DmMessage) => {
    const supabase = createClient();
    if (message.bookmarked) {
      await supabase
        .from("dm_message_bookmarks")
        .delete()
        .eq("user_id", user.id)
        .eq("message_id", message.id);
      setMessages((items) =>
        items.map((item) =>
          item.id === message.id
            ? { ...item, bookmarked: false, bookmark_folder_id: null }
            : item,
        ),
      );
      setBookmarkRows((rows) => rows.filter((r) => r.id !== message.id));
    } else {
      void loadBookmarkFolders().then(() =>
        setSheet({ type: "bookmark-folder", message, folderId: "" }),
      );
    }
  };

  const saveBookmarkToFolder = async (message: DmMessage, folderId: string) => {
    const supabase = createClient();
    const row: Record<string, unknown> = {
      user_id: user.id,
      message_id: message.id,
    };
    if (folderId) row.folder_id = folderId;
    const { error: markError } = await supabase
      .from("dm_message_bookmarks")
      .insert(row);
    if (markError) {
      notify(markError.message, "error");
      return;
    }
    setMessages((items) =>
      items.map((item) =>
        item.id === message.id
          ? {
              ...item,
              bookmarked: true,
              bookmark_folder_id: folderId || null,
            }
          : item,
      ),
    );
    notify(folderId ? "폴더에 저장했어요." : "북마크했어요.", "success");
  };

  const loadBookmarkFolders = async () => {
    const { data, error: folderError } = await createClient()
      .from("dm_bookmark_folders")
      .select("id,user_id,name,sort,created_at")
      .eq("user_id", user.id)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true });
    if (folderError) {
      setError(folderError.message);
      return;
    }
    setBookmarkFolders((data ?? []) as DmBookmarkFolder[]);
  };

  const createBookmarkFolder = async (name: string) => {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return;
    const { data, error: createError } = await createClient()
      .from("dm_bookmark_folders")
      .insert({
        user_id: user.id,
        name: trimmed,
        sort: bookmarkFolders.length,
      })
      .select("id,user_id,name,sort,created_at")
      .single();
    if (createError) {
      notify(createError.message, "error");
      return;
    }
    if (data) setBookmarkFolders((items) => [...items, data as DmBookmarkFolder]);
    notify("폴더를 만들었어요.", "success");
  };

  const reportMessage = async (message: DmMessage) => {
    setSheet({ type: "report", message, reason: "spam", details: "" });
  };

  const submitReport = async () => {
    if (!sheet || sheet.type !== "report") return;
    const allowed = ["spam", "abuse", "sexual", "illegal", "privacy", "other"];
    if (!allowed.includes(sheet.reason)) {
      notify("신고 사유가 올바르지 않습니다.", "error");
      return;
    }
    const { error: reportError } = await createClient().from("chat_reports").insert({
      reporter_id: user.id,
      reported_user_id: sheet.message.sender_id,
      conversation_id: sheet.message.conversation_id,
      message_id: sheet.message.id,
      reason: sheet.reason,
      details: sheet.details,
    });
    setSheet(null);
    if (reportError) notify(reportError.message, "error");
    else notify("신고가 접수됐어요.", "success");
  };

  const loadBookmarks = async () => {
    const supabase = createClient();
    await loadBookmarkFolders();
    let query = supabase
      .from("dm_message_bookmarks")
      .select("message_id,created_at,folder_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(80);
    if (bookmarkFolderFilter === "inbox") {
      query = query.is("folder_id", null);
    } else if (bookmarkFolderFilter !== "all") {
      query = query.eq("folder_id", bookmarkFolderFilter);
    }
    const { data: marks, error: markError } = await query;
    if (markError) {
      setError(markError.message);
      return;
    }
    const ids = (marks ?? []).map((m) => m.message_id);
    const folderByMsg = Object.fromEntries(
      (marks ?? []).map((m) => [
        m.message_id,
        (m as { folder_id?: string | null }).folder_id ?? null,
      ]),
    );
    if (!ids.length) {
      setBookmarkRows([]);
      return;
    }
    const { data, error: msgError } = await supabase
      .from("dm_messages")
      .select(
        "id,conversation_id,sender_id,content,created_at,message_kind,payload,profiles:sender_id(nickname,avatar_url)",
      )
      .in("id", ids);
    if (msgError) {
      setError(msgError.message);
      return;
    }
    const byId = Object.fromEntries((data ?? []).map((row) => [row.id, row]));
    setBookmarkRows(
      ids
        .map((id) => byId[id])
        .filter(Boolean)
        .map((row) => {
          const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
          return {
            id: row.id,
            conversation_id: row.conversation_id,
            sender_id: row.sender_id,
            content: row.content,
            created_at: row.created_at,
            author: {
              nickname: profile?.nickname ?? "익명",
              avatar_url: profile?.avatar_url ?? null,
            },
            attachments: [],
            reactions: [],
            reply_to_id: null,
            edited_at: null,
            deleted_at: null,
            message_kind: row.message_kind ?? "text",
            payload: row.payload ?? {},
            bookmarked: true,
            bookmark_folder_id: folderByMsg[row.id] ?? null,
          } as DmMessage;
        }),
    );
  };

  const openTopicRoom = async (topicKey: string) => {
    try {
      const id = await joinTopic(topicKey);
      await refreshConversations();
      const fromList = conversations.find((c) => c.id === id);
      const roomMeta = topicRooms.find((r) => r.topic_key === topicKey);
      const preview: DmConversationPreview = fromList ?? {
        id,
        title: roomMeta?.topic_label
          ? `${roomMeta.topic_label} 스터디방`
          : roomMeta?.title ?? `${topicKey} 스터디방`,
        isGroup: true,
        avatar_url: null,
        members: [
          {
            id: user.id,
            nickname: user.nickname,
            avatar_url: user.avatar_url,
            role: "member",
          },
        ],
        otherUser: null,
        kind: "topic",
        topicKey,
        topicLabel: roomMeta?.topic_label ?? null,
        posting_mode:
          (roomMeta?.posting_mode as DmConversationPreview["posting_mode"]) ??
          null,
        lastMessage: null,
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      };
      await openThread(preview);
      notify(
        roomMeta?.joined || fromList ? "스터디방을 열었어요." : "스터디방에 입장했어요.",
        "success",
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "스터디방 입장 실패";
      setError(message);
      notify(message, "error");
    }
  };

  const startVoice = async () => {
    if (!activeConversation || recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-${Date.now()}.webm`, {
          type: "audio/webm",
        });
        void queueFiles([file]).then(() => {
          setShareMode("none");
        });
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("마이크 권한을 확인해 주세요.");
    }
  };

  const stopVoice = () => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setRecording(false);
  };

  const votePoll = async (message: DmMessage, key: string) => {
    const { data, error: voteError } = await createClient().rpc("vote_chat_poll", {
      p_message_id: message.id,
      p_option_key: key,
    });
    if (voteError) {
      setError(voteError.message);
      return;
    }
    if (data) {
      setMessages((items) =>
        items.map((item) =>
          item.id === message.id
            ? { ...item, payload: data as Record<string, unknown> }
            : item,
        ),
      );
    }
  };

  const validateFiles = (files: File[]) => {
    if (files.length > MAX_FILES) return "한 번에 최대 6개까지 보낼 수 있어요.";
    for (const file of files) {
      if (!user.isAdmin && IMAGE_TYPES.has(file.type) && file.size > MAX_IMAGE_BYTES)
        return `${file.name}: 최적화 후에도 10MB를 넘습니다.`;
      if (!user.isAdmin && VIDEO_TYPES.has(file.type) && file.size > MAX_VIDEO_BYTES)
        return `${file.name}: 동영상은 파일당 100MB까지 가능해요.`;
      if (
        !user.isAdmin &&
        !IMAGE_TYPES.has(file.type) &&
        !VIDEO_TYPES.has(file.type) &&
        file.size > MAX_FILE_BYTES
      )
        return `${file.name}: 일반 파일은 30MB까지 가능해요.`;
    }
    return null;
  };

  const queueFiles = async (files: File[]) => {
    if (!files.length) return;
    setPreparingFiles(true);
    try {
      const optimizedFiles = await Promise.all(files.map(optimizeChatImage));
      const nextFiles = [...selectedFiles, ...optimizedFiles];
      const validation = validateFiles(nextFiles);
      if (validation) {
        setError(validation);
        return;
      }
      setError(null);
      setSelectedFiles(nextFiles);
    } finally {
      setPreparingFiles(false);
    }
  };

  const isFileDrag = (event: React.DragEvent) =>
    Array.from(event.dataTransfer.types).includes("Files");

  const handleDragEnter = (event: React.DragEvent) => {
    if (view !== "thread" || !isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (event: React.DragEvent) => {
    if (view !== "thread" || !isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: React.DragEvent) => {
    if (view !== "thread" || !isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFiles(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    if (view !== "thread" || !isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    void queueFiles(Array.from(event.dataTransfer.files));
  };

  const handleComposerPaste = (event: React.ClipboardEvent) => {
    const items = Array.from(event.clipboardData?.items ?? []);
    const pastedFiles = items
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!pastedFiles.length) return;
    event.preventDefault();
    void queueFiles(pastedFiles);
    notify("클립보드 이미지를 첨부했어요.", "success");
  };


  const pinMessage = async (message: DmMessage | null) => {
    if (!activeConversation) return;
    const supabase = createClient();
    if (!message) {
      const primaryId =
        activeConversation.pinned_message_id ?? pinnedList[0]?.message_id ?? null;
      if (!primaryId) return;
      const { error: pinError } = await supabase.rpc("remove_dm_pinned_message", {
        p_conversation_id: activeConversation.id,
        p_message_id: primaryId,
      });
      if (pinError) setError(pinError.message);
      else {
        await loadPinnedList(activeConversation.id);
        setActiveConversation((c) =>
          c
            ? {
                ...c,
                pinned_message_id:
                  pinnedList.find((p) => p.message_id !== primaryId)?.message_id ??
                  null,
              }
            : c,
        );
        setPinnedBanner(null);
        await refreshConversations();
      }
      return;
    }
    const alreadyPinned = pinnedList.some((p) => p.message_id === message.id);
    const { error: pinError } = alreadyPinned
      ? await supabase.rpc("remove_dm_pinned_message", {
          p_conversation_id: activeConversation.id,
          p_message_id: message.id,
        })
      : await supabase.rpc("add_dm_pinned_message", {
          p_conversation_id: activeConversation.id,
          p_message_id: message.id,
        });
    if (pinError) setError(pinError.message);
    else {
      await loadPinnedList(activeConversation.id);
      setActiveConversation((c) =>
        c
          ? {
              ...c,
              pinned_message_id: alreadyPinned
                ? c.pinned_message_id === message.id
                  ? null
                  : c.pinned_message_id
                : c.pinned_message_id ?? message.id,
            }
          : c,
      );
      if (!alreadyPinned) setPinnedBanner(message);
      else if (activeConversation.pinned_message_id === message.id) {
        setPinnedBanner(null);
      }
      await refreshConversations();
    }
  };

  const doCheckin = async () => {
    if (!activeConversation) return;
    setSheet({ type: "checkin", note: "" });
  };

  const submitCheckin = async () => {
    if (!activeConversation || !sheet || sheet.type !== "checkin") return;
    const { data, error: checkError } = await createClient().rpc("chat_checkin", {
      p_conversation_id: activeConversation.id,
      p_note: sheet.note,
    });
    setSheet(null);
    if (checkError) notify(checkError.message, "error");
    else {
      const streak = (data as { streak?: number } | null)?.streak;
      if (streak) notify(`${streak}일 연속 인증!`, "success");
      await bumpDailyDone();
      await loadMessages(activeConversation.id);
    }
  };

  const buildSharePayload = (nowMs: number) => {
    if (shareMode === "exam") {
      const [metaSubject, year, questionNo] = shareMeta.split("|").map((s) => s.trim());
      const idParts = (shareExamId || "").split("-");
      const subjectSlug =
        idParts.length >= 3 ? idParts.slice(0, -2).join("-") : metaSubject;
      return {
        kind: "exam_card" as const,
        content: draft.trim() || "기출 카드를 공유했어요.",
        payload: {
          examId: shareExamId || "manual",
          subject: subjectSlug || undefined,
          subjectLabel: /[가-힣]/.test(metaSubject || "") ? metaSubject : undefined,
          year: year || idParts.at(-2) || undefined,
          questionNo: questionNo || idParts.at(-1) || undefined,
          stem: shareStem.trim() || draft.trim(),
          label: "같이 풀어봐요",
          href: shareExamId?.startsWith("/")
            ? shareExamId
            : subjectSlug && (year || idParts.at(-2)) && (questionNo || idParts.at(-1))
              ? `/exam/${subjectSlug}/${year || idParts.at(-2)}/${questionNo || idParts.at(-1)}`
              : undefined,
        } satisfies ExamCardPayload,
      };
    }
    if (shareMode === "wrong") {
      const [metaSubject, year, questionNo] = shareMeta.split("|").map((s) => s.trim());
      const idParts = (shareExamId || "").split("-");
      const subjectSlug =
        idParts.length >= 3 ? idParts.slice(0, -2).join("-") : metaSubject;
      // wrong list bulk via shareStem JSON
      let items: WrongSharePayload["items"];
      try {
        const parsed = JSON.parse(shareStem);
        if (Array.isArray(parsed)) items = parsed;
      } catch { /* single */ }
      return {
        kind: "wrong_share" as const,
        content: draft.trim() || (items ? `오답 ${items.length}문항 공유` : "오답을 공유했어요."),
        payload: {
          examId: shareExamId || "manual",
          subject: subjectSlug || undefined,
          subjectLabel: /[가-힣]/.test(metaSubject || "") ? metaSubject : undefined,
          year: year || undefined,
          questionNo: questionNo || undefined,
          stem: items ? `${items.length}문항` : shareStem.trim() || draft.trim(),
          myPick: sharePick || undefined,
          correctLabel: undefined,
          items,
          href:
            !items && subjectSlug && year && questionNo
              ? `/exam/${subjectSlug}/${year}/${questionNo}`
              : undefined,
        } satisfies WrongSharePayload,
      };
    }
    if (shareMode === "timer") {
      const endsAt = new Date(nowMs + timerMinutes * 60_000).toISOString();
      return {
        kind: "timer" as const,
        content: draft.trim() || `${timerMinutes}분 타이머`,
        payload: {
          minutes: timerMinutes,
          label: draft.trim() || undefined,
          endsAt,
        } satisfies TimerPayload,
      };
    }
    if (shareMode === "poll") {
      const q = pollQuestion.trim() || draft.trim() || "OX 폴";
      const dueAt = new Date(
        nowMs + Math.max(1, pollDueHours) * 60 * 60 * 1000,
      ).toISOString();
      return {
        kind: "poll" as const,
        content: q,
        payload: {
          question: q,
          options: [
            { key: "O", label: "O" },
            { key: "X", label: "X" },
          ],
          dueAt,
          correctKey: pollCorrectKey,
          isQuiz: true,
          revealMode: "on_close",
        } satisfies PollPayload,
      };
    }
    if (shareMode === "mock") {
      const [subject, year] = shareMeta.split("|").map((s) => s.trim());
      const href =
        subject && year
          ? `/exam/${subject}/${year}/mock`
          : shareExamId || "/exam";
      return {
        kind: "mock_invite" as const,
        content: draft.trim() || "모의고사 같이 풀어요",
        payload: {
          subject: subject || "civillaw",
          year: year || new Date().getFullYear(),
          href,
          label: draft.trim() || undefined,
        } satisfies MockInvitePayload,
      };
    }
    if (shareMode === "note") {
      const title = noteTitle.trim() || "학습 노트";
      const body = shareStem.trim() || draft.trim();
      return {
        kind: "note_card" as const,
        content: title,
        payload: {
          title,
          body,
          subject: shareMeta || undefined,
          collapsedByDefault: true,
        } satisfies NoteCardPayload,
      };
    }
    if (shareMode === "live") {
      const title = liveTitle.trim() || draft.trim() || "라이브 스터디";
      const endsAt = new Date(nowMs + timerMinutes * 60_000).toISOString();
      return {
        kind: "live_session" as const,
        content: title,
        payload: {
          title,
          subject: shareMeta || undefined,
          endsAt,
          hostId: user.id,
          hostNickname: user.nickname,
          status: "live",
          minutes: timerMinutes,
        } satisfies LiveSessionPayload,
      };
    }
    return {
      kind: "text" as const,
      content: draft.trim(),
      payload: {} as Record<string, unknown>,
    };
  };

  const sendMessage = async (options?: {
    overrideContent?: string;
    silent?: boolean;
    scheduledFor?: string;
  }) => {
    const overrideText = options?.overrideContent;
    const sharing = !overrideText && shareMode !== "none";
    const textContent = (overrideText ?? draft).trim();
    const filesToSend = overrideText ? [] : selectedFiles;
    if (
      (!textContent && filesToSend.length === 0 && !sharing) ||
      !activeConversation ||
      sending ||
      preparingFiles
    )
      return;
    if (activeConversation.posting_mode === "admin_only" && !user.isAdmin) {
      notify("채널은 운영자만 글을 올릴 수 있어요", "error");
      return;
    }
    if (sharing && shareMode === "exam" && !shareStem.trim() && !draft.trim()) {
      setError("기출 지문을 입력해 주세요.");
      return;
    }
    if (sharing && shareMode === "note" && !(shareStem.trim() || draft.trim())) {
      setError("노트 본문을 입력해 주세요.");
      return;
    }
    if (sharing && shareMode === "live" && !(liveTitle.trim() || draft.trim())) {
      setError("라이브 제목을 입력해 주세요.");
      return;
    }
    const validation = validateFiles(filesToSend);
    if (validation) {
      setError(validation);
      return;
    }

    const convId = activeConversation.id;
    const nowMs = new Date().getTime();
    const share = overrideText
      ? { kind: "text" as const, content: textContent, payload: {} as Record<string, unknown> }
      : buildSharePayload(nowMs);
    const payloadWithFlags: Record<string, unknown> = options?.silent
      ? { ...share.payload, silent: true }
      : { ...share.payload };
    const mentionIds = extractMentionUserIds(
      share.content,
      activeConversation.members.map((m) => ({ id: m.id, nickname: m.nickname })),
    );
    const scheduledIso = options?.scheduledFor
      ? new Date(options.scheduledFor).toISOString()
      : null;
    if (scheduledIso && new Date(scheduledIso).getTime() <= nowMs + 30_000) {
      notify("예약 시간은 최소 1분 이후로 설정해 주세요.", "error");
      return;
    }

    const replySnapshot = replyTo;
    const threadRootSnapshot = threadRoot;
    const nowIso = new Date().toISOString();
    const tempId = `opt-${randomId()}`;
    const optimisticBlobUrls: string[] = [];
    const optimisticAttachments: DmAttachment[] = filesToSend.map((file, idx) => {
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      if (previewUrl) optimisticBlobUrls.push(previewUrl);
      return {
        id: `${tempId}-att-${idx}`,
        message_id: tempId,
        conversation_id: convId,
        uploader_id: user.id,
        file_path: "",
        file_name: file.name,
        mime_type: file.type || "application/octet-stream",
        file_size: file.size,
        kind: file.type.startsWith("image/")
          ? "image"
          : file.type.startsWith("video/")
            ? "video"
            : file.type.startsWith("audio/")
              ? "audio"
              : "file",
        width: null,
        height: null,
        duration_seconds: null,
        signed_url: previewUrl,
        created_at: nowIso,
      };
    });

    const optimisticMsg: LocalDmMessage = {
      id: tempId,
      conversation_id: convId,
      sender_id: user.id,
      content: share.content,
      reply_to_id: replySnapshot?.id ?? null,
      reply_to: replySnapshot ?? null,
      edited_at: null,
      deleted_at: null,
      created_at: nowIso,
      author: { nickname: user.nickname, avatar_url: user.avatar_url },
      attachments: optimisticAttachments,
      reactions: [],
      views: [],
      message_kind: share.kind,
      payload: payloadWithFlags,
      scheduled_for: scheduledIso,
      published_at: scheduledIso ? null : nowIso,
      mention_user_ids: mentionIds,
      thread_root_id:
        threadRootSnapshot?.id ??
        replySnapshot?.thread_root_id ??
        replySnapshot?.id ??
        null,
      _optimistic: "sending",
    };

    setMessages((prev) => {
      const next = [...prev, optimisticMsg];
      const cached = roomCacheRef.current.get(convId);
      roomCacheRef.current.set(convId, {
        messages: next,
        hasMore: cached?.hasMore ?? hasOlderMessages,
      });
      return next;
    });
    if (!overrideText) {
      updateDraftForActiveRoom("");
      setSelectedFiles([]);
      setShareMode("none");
      setShareExamId("");
      setShareStem("");
      setShareMeta("");
      setSharePick("");
      setPollQuestion("");
      setNoteTitle("");
      setLiveTitle("");
      clearChatShareDraft();
    }
    setReplyTo(null);
    setThreadRoot(null);
    setSendMenuOpen(false);
    setScheduledForInput("");
    setTimeout(scrollToBottom, 16);

    setSending(true);
    setError(null);
    const supabase = createClient();
    const reservations: Array<{ id: string; path: string; file: File }> = [];

    const markFailed = (reason: string) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, _optimistic: "failed" } : m)),
      );
      setError(reason);
      setUploadProgress(null);
      setSending(false);
    };

    try {
      for (const file of filesToSend) {
        const { data, error: reservationError } = await supabase.rpc(
          "reserve_chat_upload",
          {
            p_conversation_id: convId,
            p_file_name: file.name,
            p_file_size: file.size,
            p_mime_type: file.type || "application/octet-stream",
          },
        );
        const reservation = Array.isArray(data) ? data[0] : null;
        if (reservationError || !reservation) {
          await Promise.all(
            reservations.map((item) =>
              supabase.rpc("cancel_chat_upload", { p_reservation_id: item.id }),
            ),
          );
          markFailed(reservationError?.message ?? "첨부 용량을 확인할 수 없습니다.");
          return;
        }
        reservations.push({
          id: reservation.reservation_id as string,
          path: reservation.file_path as string,
          file,
        });
      }

      const insertRow: Record<string, unknown> = {
        conversation_id: convId,
        sender_id: user.id,
        content: share.content,
        reply_to_id: replySnapshot?.id ?? null,
        thread_root_id:
          threadRootSnapshot?.id ??
          replySnapshot?.thread_root_id ??
          replySnapshot?.id ??
          null,
        message_kind: share.kind,
        payload: payloadWithFlags,
        mention_user_ids: mentionIds,
        scheduled_for: scheduledIso,
        published_at: scheduledIso ? null : nowIso,
      };

      const { data: inserted, error: insertError } = await supabase
        .from("dm_messages")
        .insert(insertRow)
        .select("id,created_at")
        .single();
      if (insertError || !inserted) {
        await Promise.all(
          reservations.map((item) =>
            supabase.rpc("cancel_chat_upload", { p_reservation_id: item.id }),
          ),
        );
        markFailed(insertError?.message ?? "메시지를 보낼 수 없습니다.");
        return;
      }

      if (share.kind === "poll") {
        const { data: eventRow } = await supabase
          .from("chat_study_events")
          .insert({
            conversation_id: convId,
            creator_id: user.id,
            kind: "poll",
            title: (share.payload as PollPayload).question,
            body: "",
            options: (share.payload as PollPayload).options,
            due_at: (share.payload as PollPayload).dueAt ?? null,
          })
          .select("id")
          .single();
        if (eventRow?.id) {
          const { error: attachError } = await supabase.rpc(
            "attach_poll_event_to_message",
            { p_message_id: inserted.id, p_event_id: eventRow.id },
          );
          if (attachError) setError(attachError.message);
        }
      }

      if (reservations.length > 0) {
        setUploadProgress({ current: 0, total: reservations.length });
        for (let idx = 0; idx < reservations.length; idx += 1) {
          const reservation = reservations[idx];
          setUploadProgress({ current: idx + 1, total: reservations.length });
          const { file, path } = reservation;
          const { error: uploadError } = await supabase.storage
            .from("chat-media")
            .upload(path, file, { contentType: file.type, cacheControl: "3600" });
          if (uploadError) {
            await supabase.rpc("cancel_chat_upload", {
              p_reservation_id: reservation.id,
            });
            setError(`${file.name} 업로드 실패: ${uploadError.message}`);
            continue;
          }
          const { error: metaError } = await supabase.rpc("complete_chat_upload", {
            p_reservation_id: reservation.id,
            p_message_id: inserted.id,
          });
          if (metaError) {
            await supabase.storage.from("chat-media").remove([path]);
            await supabase.rpc("cancel_chat_upload", {
              p_reservation_id: reservation.id,
            });
            setError(`${file.name} 연결 실패: ${metaError.message}`);
          }
        }
      }

      const realId = inserted.id as string;
      const realCreatedAt = (inserted.created_at as string) || nowIso;

      if (reservations.length > 0 || share.kind === "poll") {
        await fetchSingleMessage(convId, realId, tempId);
        optimisticBlobUrls.forEach((u) => URL.revokeObjectURL(u));
      } else {
        const finalized: LocalDmMessage = {
          ...optimisticMsg,
          id: realId,
          created_at: realCreatedAt,
          _optimistic: undefined,
        };
        setMessages((prev) => {
          const deduped = prev.filter((m) => m.id !== realId);
          const next = deduped.map((m) => (m.id === tempId ? finalized : m));
          const cached = roomCacheRef.current.get(convId);
          roomCacheRef.current.set(convId, {
            messages: next,
            hasMore: cached?.hasMore ?? hasOlderMessages,
          });
          return next;
        });
      }

      setConversations((items) =>
        items
          .map((item) =>
            item.id === convId
              ? {
                  ...item,
                  updatedAt: realCreatedAt,
                  lastMessage: {
                    id: realId,
                    conversation_id: convId,
                    content: share.content,
                    created_at: realCreatedAt,
                    sender_id: user.id,
                    message_kind: share.kind,
                  },
                }
              : item,
          )
          .sort(
            (a, b) =>
              (b.pinnedAt ? 1 : 0) - (a.pinnedAt ? 1 : 0) ||
              b.updatedAt.localeCompare(a.updatedAt),
          ),
      );
      if (scheduledIso) {
        notify("예약 메시지를 등록했어요.", "success");
      } else if (options?.silent) {
        notify("조용히 전송했어요.", "success");
      }
    } finally {
      setUploadProgress(null);
      setSending(false);
    }
  };

  const removeFailedMessage = useCallback((tempId: string) => {
    setMessages((prev) => {
      const target = prev.find((m) => m.id === tempId);
      target?.attachments?.forEach((att) => {
        if (att.signed_url?.startsWith("blob:")) URL.revokeObjectURL(att.signed_url);
      });
      return prev.filter((m) => m.id !== tempId);
    });
  }, []);

  const retryOptimisticMessage = async (failedMsg: LocalDmMessage) => {
    removeFailedMessage(failedMsg.id);
    await sendMessage({
      overrideContent: failedMsg.content,
      silent: Boolean((failedMsg.payload as { silent?: boolean } | undefined)?.silent),
      scheduledFor: failedMsg.scheduled_for ?? undefined,
    });
  };

  const reactToMessage = async (message: DmMessage, emoji: string) => {
    if ((message as LocalDmMessage)._optimistic) return;
    const supabase = createClient();
    const mine = message.reactions.find(
      (reaction) => reaction.user_id === user.id && reaction.emoji === emoji,
    );
    const applyLocal = (adding: boolean) => {
      const updater = (prev: LocalDmMessage[]) =>
        prev.map((item) => {
          if (item.id !== message.id) return item;
          const nextReactions = adding
            ? [
                ...item.reactions,
                {
                  id: `opt-r-${randomId()}`,
                  message_id: item.id,
                  user_id: user.id,
                  emoji,
                  created_at: new Date().toISOString(),
                },
              ]
            : item.reactions.filter(
                (r) => !(r.user_id === user.id && r.emoji === emoji),
              );
          return { ...item, reactions: nextReactions };
        });
      setMessages(updater);
      if (activeConversation) {
        const cached = roomCacheRef.current.get(activeConversation.id);
        if (cached) {
          roomCacheRef.current.set(activeConversation.id, {
            ...cached,
            messages: updater(cached.messages),
          });
        }
      }
    };

    applyLocal(!mine);
    const { error: reactErr } = mine
      ? await supabase
          .from("dm_message_reactions")
          .delete()
          .eq("message_id", message.id)
          .eq("user_id", user.id)
          .eq("emoji", emoji)
      : await supabase
          .from("dm_message_reactions")
          .insert({ message_id: message.id, user_id: user.id, emoji });
    if (reactErr) {
      applyLocal(Boolean(mine));
      notify(reactErr.message, "error");
    }
  };

  const recordMessageView = async (message: DmMessage) => {
    if (
      message.message_kind !== "exam_card" &&
      message.message_kind !== "wrong_share"
    )
      return;
    if (message.views?.some((v) => v.user_id === user.id)) return;
    const { data: count, error: viewError } = await createClient().rpc(
      "record_dm_message_view",
      { p_message_id: message.id },
    );
    if (viewError) return;
    setMessages((items) =>
      items.map((item) => {
        if (item.id !== message.id) return item;
        const already = item.views?.some((v) => v.user_id === user.id);
        if (already) return item;
        const nextViews = [
          ...(item.views ?? []),
          { message_id: item.id, user_id: user.id },
        ];
        if (typeof count === "number" && nextViews.length < count) {
          return { ...item, views: nextViews };
        }
        return { ...item, views: nextViews };
      }),
    );
  };

  const editMessage = async (message: DmMessage) => {
    setSheet({ type: "edit", message, value: message.content });
  };

  const submitEdit = async () => {
    if (!sheet || sheet.type !== "edit" || !sheet.value.trim()) return;
    const targetMsg = sheet.message;
    const nextValue = sheet.value;
    const prevContent = targetMsg.content;
    const prevEditedAt = targetMsg.edited_at;
    setSheet(null);

    const patchEdit = (content: string, editedAt: string | null) => {
      setMessages((prev) => {
        const next = prev.map((m) =>
          m.id === targetMsg.id ? { ...m, content, edited_at: editedAt } : m,
        );
        if (activeConversation) {
          const cached = roomCacheRef.current.get(activeConversation.id);
          if (cached) roomCacheRef.current.set(activeConversation.id, { ...cached, messages: next });
        }
        return next;
      });
    };

    patchEdit(nextValue, new Date().toISOString());
    const { error: editError } = await createClient().rpc("update_dm_message", {
      p_message_id: targetMsg.id,
      p_content: nextValue,
    });
    if (editError) {
      patchEdit(prevContent, prevEditedAt);
      notify(editError.message, "error");
    }
  };

  const deleteMessage = async (message: DmMessage) => {
    if (!window.confirm("이 메시지를 삭제할까요?")) return;
    const supabase = createClient();
    const deletedIso = new Date().toISOString();
    const prevDeleted = message.deleted_at;
    const prevAttachments = message.attachments;

    const patchDelete = (deletedAt: string | null, attachments: DmAttachment[]) => {
      setMessages((prev) => {
        const next = prev.map((m) =>
          m.id === message.id ? { ...m, deleted_at: deletedAt, attachments } : m,
        );
        if (activeConversation) {
          const cached = roomCacheRef.current.get(activeConversation.id);
          if (cached) roomCacheRef.current.set(activeConversation.id, { ...cached, messages: next });
        }
        return next;
      });
    };

    patchDelete(deletedIso, []);
    if (prevAttachments.length) {
      const { error: storageError } = await supabase.storage
        .from("chat-media")
        .remove(prevAttachments.map((attachment) => attachment.file_path));
      if (storageError) {
        patchDelete(prevDeleted, prevAttachments);
        setError(`첨부파일 정리 실패: ${storageError.message}`);
        return;
      }
    }
    const { error: deleteError } = await supabase.rpc("delete_dm_message", {
      p_message_id: message.id,
    });
    if (deleteError) {
      patchDelete(prevDeleted, prevAttachments);
      setError(deleteError.message);
    }
  };

  const toggleSelectMessage = useCallback((messageId: string) => {
    setSelectedMsgIds((prev) =>
      prev.includes(messageId) ? prev.filter((id) => id !== messageId) : [...prev, messageId],
    );
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedMsgIds([]);
  }, []);

  const copySelectedMessages = async () => {
    const picked = messages.filter((m) => selectedMsgIds.includes(m.id) && !m.deleted_at);
    if (!picked.length) return;
    const text = picked
      .map((m) => `[${m.author.nickname}] ${m.content || "(첨부파일)"}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      notify(`${picked.length}개 메시지를 복사했어요.`, "success");
      exitSelectMode();
    } catch {
      notify("클립보드 복사에 실패했어요.", "error");
    }
  };

  const bookmarkSelectedMessages = async () => {
    const picked = messages.filter((m) => selectedMsgIds.includes(m.id) && !m.deleted_at && !m._optimistic);
    if (!picked.length) return;
    const rows = picked.map((m) => ({ user_id: user.id, message_id: m.id }));
    const { error: markErr } = await createClient()
      .from("dm_message_bookmarks")
      .upsert(rows, { onConflict: "user_id,message_id" });
    if (markErr) {
      notify(markErr.message, "error");
      return;
    }
    const idSet = new Set(picked.map((m) => m.id));
    setMessages((prev) =>
      prev.map((m) => (idSet.has(m.id) ? { ...m, bookmarked: true } : m)),
    );
    notify(`${picked.length}개 메시지를 북마크했어요.`, "success");
    exitSelectMode();
  };

  const deleteSelectedMessages = async () => {
    const mine = messages.filter(
      (m) => selectedMsgIds.includes(m.id) && m.sender_id === user.id && !m.deleted_at && !m._optimistic,
    );
    if (!mine.length) {
      notify("본인이 보낸 메시지만 삭제할 수 있어요.", "info");
      return;
    }
    if (!window.confirm(`선택한 내 메시지 ${mine.length}개를 삭제할까요?`)) return;
    const supabase = createClient();
    const nowIso = new Date().toISOString();
    const idSet = new Set(mine.map((m) => m.id));
    setMessages((prev) =>
      prev.map((m) => (idSet.has(m.id) ? { ...m, deleted_at: nowIso, attachments: [] } : m)),
    );
    await Promise.all(
      mine.map((m) => supabase.rpc("delete_dm_message", { p_message_id: m.id })),
    );
    notify(`${mine.length}개 메시지를 삭제했어요.`, "success");
    exitSelectMode();
  };

  const forwardSelectedMessages = () => {
    const picked = messages.filter((m) => selectedMsgIds.includes(m.id) && !m.deleted_at && !m._optimistic);
    if (!picked.length) return;
    setSheet({ type: "bulk-forward", messages: picked });
  };

  const executeBulkForward = async (targets: LocalDmMessage[], conversationId: string) => {
    const supabase = createClient();
    const rows = targets.map((m) => ({
      conversation_id: conversationId,
      sender_id: user.id,
      content: m.content || "전달된 메시지",
      message_kind: m.message_kind ?? "text",
      payload: { ...(m.payload ?? {}), forwarded: true, forwardedFromId: m.id },
      published_at: new Date().toISOString(),
      mention_user_ids: [],
    }));
    const { error: fwdErr } = await supabase.from("dm_messages").insert(rows);
    setSheet(null);
    if (fwdErr) notify(fwdErr.message, "error");
    else {
      notify(`${targets.length}개 메시지를 전달했어요.`, "success");
      exitSelectMode();
    }
  };

  const requestDesktopNotifications = async () => {
    if (!("Notification" in window)) {
      setError("이 브라우저는 알림을 지원하지 않아요.");
      return;
    }
    const permission = await Notification.requestPermission();
    setError(
      permission === "granted"
        ? "새 메시지 알림을 켰어요."
        : "브라우저에서 알림 권한이 차단됐어요.",
    );
  };

  const createStudyTool = async () => {
    if (!activeConversation || !studyTitle.trim()) return;
    const supabase = createClient();
    const title = studyTitle.trim();
    const row: Record<string, unknown> = {
      conversation_id: activeConversation.id,
      creator_id: user.id,
      kind: studyKind === "weekly" ? "weekly" : studyKind,
      title,
      body: "",
      pinned: studyKind === "notice",
    };
    if (studyKind === "weekly") {
      const kstParts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Seoul",
        weekday: "short",
      }).formatToParts(new Date());
      const wd = kstParts.find((p) => p.type === "weekday")?.value ?? "Sun";
      const map: Record<string, number> = {
        Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
      };
      row.recurrence = "weekly";
      row.weekday = map[wd] ?? 0;
      row.time_of_day = "20:00";
      row.due_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (studyKind === "schedule") {
      const due = studyDueAt
        ? new Date(studyDueAt).toISOString()
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      row.due_at = due;
      row.body = studyPlace;
    }
    if (studyKind === "poll") {
      row.options = [
        { key: "O", label: "O" },
        { key: "X", label: "X" },
      ];
    }
    const { data: eventRow, error: studyError } = await supabase
      .from("chat_study_events")
      .insert(row)
      .select("id,due_at")
      .maybeSingle();
    if (studyError) {
      setError(studyError.message);
      return;
    }

    if (studyKind === "notice") {
      const { data: noticeMsg, error: noticeError } = await supabase
        .from("dm_messages")
        .insert({
          conversation_id: activeConversation.id,
          sender_id: user.id,
          content: `📌 공지: ${title}`,
          message_kind: "system",
          payload: { kind: "notice", title },
          published_at: new Date().toISOString(),
          mention_user_ids: [],
        })
        .select("id,content,created_at,sender_id,conversation_id,message_kind,payload")
        .single();
      if (!noticeError && noticeMsg) {
        await pinMessage({
          id: noticeMsg.id,
          conversation_id: activeConversation.id,
          sender_id: user.id,
          content: noticeMsg.content,
          created_at: noticeMsg.created_at,
          author: { nickname: user.nickname, avatar_url: user.avatar_url },
          attachments: [],
          reactions: [],
          reply_to_id: null,
          edited_at: null,
          deleted_at: null,
          message_kind: "system",
          payload: { kind: "notice", title },
        });
      }
    }

    if (studyKind === "schedule") {
      const dueAt =
        (eventRow?.due_at as string | undefined) ||
        (studyDueAt
          ? new Date(studyDueAt).toISOString()
          : new Date(Date.now() + 86400000).toISOString());
      await supabase.from("dm_messages").insert({
        conversation_id: activeConversation.id,
        sender_id: user.id,
        content: `📅 일정: ${title}`,
        message_kind: "schedule_share",
        payload: {
          title,
          dueAt,
          place: studyPlace || undefined,
          eventId: eventRow?.id,
        } satisfies ScheduleSharePayload,
        published_at: new Date().toISOString(),
        mention_user_ids: [],
      });
      setStudyDueAt("");
      setStudyPlace("");
    }

    setStudyTitle("");
    await loadMessages(activeConversation.id);
    notify(
      studyKind === "weekly"
        ? "주간 스터디 리마인더를 만들었어요."
        : studyKind === "notice"
          ? "공지를 고정했어요."
          : studyKind === "schedule"
            ? "일정을 공유했어요."
            : "스터디 도구를 만들었습니다.",
      "success",
    );
  };

  const forwardMessage = async (message: DmMessage, conversationId: string) => {
    if (message.deleted_at) {
      notify("삭제된 메시지는 전달할 수 없어요.", "error");
      return;
    }
    const supabase = createClient();
    const { data: inserted, error: forwardError } = await supabase
      .from("dm_messages")
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: message.content || "전달된 메시지",
        message_kind: message.message_kind ?? "text",
        payload: {
          ...(message.payload ?? {}),
          forwarded: true,
          forwardedFromId: message.id,
        },
        published_at: new Date().toISOString(),
        mention_user_ids: [],
      })
      .select("id")
      .single();
    setSheet(null);
    if (forwardError || !inserted) {
      notify(forwardError?.message ?? "전달에 실패했어요.", "error");
      return;
    }
    if (
      message.message_kind === "exam_card" ||
      message.message_kind === "wrong_share"
    ) {
      const { data: count } = await supabase.rpc("record_dm_message_repost", {
        p_source_message_id: message.id,
        p_repost_message_id: inserted.id,
      });
      if (typeof count === "number") {
        setMessages((items) =>
          items.map((item) =>
            item.id === message.id ? { ...item, repostCount: count } : item,
          ),
        );
      }
    }
    notify("전달했어요.", "success");
  };

  const quoteExamMessage = async (message: DmMessage, comment: string) => {
    if (!activeConversation) return;
    if (message.message_kind !== "exam_card" || !message.payload) {
      notify("기출 카드만 인용할 수 있어요.", "error");
      return;
    }
    const source = message.payload as unknown as ExamCardPayload;
    const quotedExam: ExamCardPayload = {
      examId: source.examId,
      subject: source.subject,
      subjectLabel: source.subjectLabel,
      year: source.year,
      questionNo: source.questionNo,
      stem: source.stem,
      label: source.label,
      href: source.href,
    };
    const trimmed = comment.trim();
    const supabase = createClient();
    const { data: inserted, error: quoteError } = await supabase
      .from("dm_messages")
      .insert({
        conversation_id: activeConversation.id,
        sender_id: user.id,
        content: trimmed || "기출을 인용했어요.",
        message_kind: "exam_card",
        payload: {
          ...quotedExam,
          quoted: true,
          quoteOfId: message.id,
          quoteComment: trimmed || undefined,
          quotedExam,
        } satisfies ExamCardPayload,
        published_at: new Date().toISOString(),
        mention_user_ids: [],
      })
      .select("id")
      .single();
    setSheet(null);
    if (quoteError || !inserted) {
      notify(quoteError?.message ?? "인용에 실패했어요.", "error");
      return;
    }
    const { data: count } = await supabase.rpc("record_dm_message_repost", {
      p_source_message_id: message.id,
      p_repost_message_id: inserted.id,
    });
    if (typeof count === "number") {
      setMessages((items) =>
        items.map((item) =>
          item.id === message.id ? { ...item, repostCount: count } : item,
        ),
      );
    }
    notify("인용했어요.", "success");
    await loadMessages(activeConversation.id);
  };

  const exportConversation = async (filter: "all" | "exam" = "all") => {
    if (!activeConversation) return;
    const res = await fetch(
      `/api/chat/export?conversationId=${encodeURIComponent(activeConversation.id)}&filter=${filter}`,
    );
    if (!res.ok) {
      notify("내보내기에 실패했어요.", "error");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-${activeConversation.title || "export"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify("대화를 내보냈어요.", "success");
  };

  const saveStudyMeta = async (dday: string, goal: string) => {
    if (!activeConversation) return;
    await manageGroup("set_dday", undefined, dday);
    await manageGroup("set_goal", undefined, goal);
    setActiveConversation((c) =>
      c ? { ...c, study_dday: dday || null, study_goal: goal || null } : c,
    );
    notify("스터디 목표·D-day를 저장했어요.", "success");
  };

  const manageGroup = async (
    action: string,
    target?: string,
    value?: string,
  ) => {
    if (!activeConversation) return;
    const { error: manageError } = await createClient().rpc("manage_dm_group", {
      p_conversation_id: activeConversation.id,
      p_action: action,
      p_target_user_id: target ?? null,
      p_value: value ?? null,
    });
    if (manageError) setError(manageError.message);
    else await refreshConversations();
  };


  const loadMemberDirectory = async (offset = 0) => {
    if (offset > 0 && memberLoadingRef.current) return;
    memberLoadingRef.current = true;
    if (offset > 0) setMemberLoadingMore(true);
    const pageSize = 200;
    try {
      const { data, count, error: dirError } = await createClient()
        .from("profiles")
        .select("id,nickname,avatar_url", { count: "exact" })
        .eq("username_set", true)
        .neq("id", user.id)
        .order("nickname", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (dirError) {
        notify(`회원 목록 실패: ${dirError.message}`, "error");
        return;
      }
      if (typeof count === "number") setMemberTotalCount(count);
      const rows = (data ?? []) as ProfileRow[];
      if (offset === 0) {
        setMemberDirectory(rows);
      } else if (rows.length > 0) {
        setMemberDirectory((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...rows.filter((item) => !seen.has(item.id))];
        });
      }
    } finally {
      memberLoadingRef.current = false;
      if (offset > 0) setMemberLoadingMore(false);
    }
  };

  const searchProfiles = async () => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    const { data, error: profileSearchError } = await createClient()
      .from("profiles")
      .select("id,nickname,avatar_url")
      .ilike("nickname", `%${query}%`)
      .eq("username_set", true)
      .limit(20);
    if (profileSearchError) {
      setError(`친구 검색 실패: ${profileSearchError.message}`);
      setSearchResults([]);
      return;
    }
    setSearchResults((data ?? []).filter((profile) => profile.id !== user.id));
  };

  const sendFriendRequest = async (profile: ProfileRow) => {
    const { error: requestError } = await createClient().rpc(
      "ensure_friendship",
      { p_other_user_id: profile.id },
    );
    if (requestError) {
      notify(
        requestError.code === "23505"
          ? "이미 친구로 추가된 사용자예요."
          : requestError.message,
        requestError.code === "23505" ? "info" : "error",
      );
      await refreshFriends();
      return;
    }
    setSearchResults((items) => items.filter((item) => item.id !== profile.id));
    await refreshFriends();
    notify(`${profile.nickname}님을 친구로 추가했어요.`, "success");
  };

  const respondFriend = async (id: string, accept: boolean) => {
    const { error: responseError } = await createClient().rpc(
      "respond_friend_request",
      { p_friendship_id: id, p_accept: accept },
    );
    if (responseError) setError(responseError.message);
    else await refreshFriends();
  };

  const createGroup = async () => {
    if (groupMembers.length < 2) {
      setError("그룹채팅에는 친구를 2명 이상 선택해주세요.");
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: groupError } = await createClient().rpc(
      "create_group_dm_conversation",
      { p_title: groupTitle.trim(), p_member_ids: groupMembers },
    );
    if (groupError || !data)
      setError(groupError?.message ?? "그룹을 만들 수 없습니다.");
    else {
      setGroupTitle("");
      setGroupMembers([]);
      await refreshConversations();
      setView("list");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      void refreshConversations();
      void refreshFriends();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, refreshConversations, refreshFriends]);

  useEffect(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 124)}px`;
  }, [draft, view]);

  useEffect(() => {
    if (!open || (view !== "thread" && view !== "thread-detail") || !activeConversation) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2500) return;
    lastTypingSentRef.current = now;
    void threadChannelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: user.id, nickname: user.nickname },
    });
  }, [activeConversation, draft, open, user.id, user.nickname, view]);

  useEffect(() => {
    if (!open || view !== "thread") return;
    const frame = window.requestAnimationFrame(() => {
      setCurrentExamContext(detectCurrentExamContext());
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, view]);

  useEffect(() => {
    if (!inlineSearchOpen || inlineSearchMatches.length === 0) return;
    const safeIdx = inlineSearchIdx % inlineSearchMatches.length;
    const targetId = inlineSearchMatches[safeIdx < 0 ? safeIdx + inlineSearchMatches.length : safeIdx];
    if (!targetId) return;
    const frame = window.requestAnimationFrame(() => jumpToMessage(targetId));
    return () => window.cancelAnimationFrame(frame);
  }, [inlineSearchIdx, inlineSearchMatches, inlineSearchOpen, jumpToMessage]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setView("global-search");
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "f" &&
        (view === "thread" || view === "thread-detail") &&
        activeConversation
      ) {
        event.preventDefault();
        setInlineSearchOpen(true);
        return;
      }
      if (lightbox) {
        if (event.key === "ArrowLeft" && lightbox.items.length > 1) {
          event.preventDefault();
          setLightbox((cur) =>
            cur
              ? {
                  ...cur,
                  index: (cur.index - 1 + cur.items.length) % cur.items.length,
                }
              : null,
          );
          return;
        }
        if (event.key === "ArrowRight" && lightbox.items.length > 1) {
          event.preventDefault();
          setLightbox((cur) =>
            cur ? { ...cur, index: (cur.index + 1) % cur.items.length } : null,
          );
          return;
        }
      }
      if (event.key !== "Escape") return;
      if (contextMenu) {
        setContextMenu(null);
        return;
      }
      if (emojiPickerOpen) {
        setEmojiPickerOpen(false);
        return;
      }
      if (sendMenuOpen) {
        setSendMenuOpen(false);
        return;
      }
      if (lightbox) {
        setLightbox(null);
        return;
      }
      if (inlineSearchOpen) {
        setInlineSearchOpen(false);
        setInlineSearchQuery("");
        return;
      }
      if (selectMode) {
        exitSelectMode();
        return;
      }
      if (sheet || plusOpen || profileId) return;
      if (friendSearchOpen) {
        setFriendSearchOpen(false);
        setSearchQuery("");
        return;
      }
      const isHubNow =
        view === "list" || view === "friends" || view === "topics" || view === "communities";
      if (!splitMode && !isHubNow) {
        goBack();
        return;
      }
      if (!isFullscreen) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeConversation,
    contextMenu,
    emojiPickerOpen,
    exitSelectMode,
    friendSearchOpen,
    goBack,
    inlineSearchOpen,
    isFullscreen,
    lightbox,
    open,
    plusOpen,
    profileId,
    selectMode,
    sendMenuOpen,
    setView,
    sheet,
    splitMode,
    view,
  ]);

  useEffect(() => {
    if (view !== "friends" && !(splitMode && hubTab === "friends")) return;
    const frame = window.requestAnimationFrame(() => void loadMemberDirectory());
    return () => window.cancelAnimationFrame(frame);
  }, [view, splitMode, hubTab]);
  useEffect(() => {
    if (view !== "bookmarks") return;
    const frame = window.requestAnimationFrame(() => void loadBookmarks());
    return () => window.cancelAnimationFrame(frame);
  }, [view, bookmarkFolderFilter]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (view === "friends" && searchQuery.trim().length >= 2) void searchProfiles();
      else if (view === "friends" && !searchQuery.trim()) setSearchResults([]);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, view]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;

    const connect = () => {
      if (channel || document.visibilityState === "hidden") return;
      const next = supabase.channel("homepage-presence", {
        config: { presence: { key: user.id } },
      });
      next.on("presence", { event: "sync" }, () => {
        const found: OnlineUser[] = [];
        for (const presences of Object.values(
          next.presenceState<OnlineUser>(),
        ))
          for (const item of presences)
            if (item.user_id !== user.id) found.push(item);
        setOnlineUsers(
          [...new Map(found.map((item) => [item.user_id, item])).values()].sort(
            (a, b) => a.nickname.localeCompare(b.nickname, "ko"),
          ),
        );
      });
      next.subscribe(async (status) => {
        if (status === "SUBSCRIBED")
          await next.track({
            user_id: user.id,
            nickname: user.nickname,
            avatar_url: user.avatar_url,
          });
      });
      channel = next;
      presenceChannelRef.current = next;
    };

    const disconnect = () => {
      if (!channel) return;
      const closing = channel;
      channel = null;
      presenceChannelRef.current = null;
      void closing.untrack();
      void supabase.removeChannel(closing);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") disconnect();
      else connect();
    };

    connect();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      disconnect();
    };
  }, [user.avatar_url, user.id, user.nickname]);

  // Active thread Realtime: single-row append + real-time KakaoTalk read receipts (same channel, $0 extra connections)
  const activeConversationId = activeConversation?.id ?? null;
  const activeConversationTitle = activeConversation?.title ?? "대화";
  const activeConversationMutedUntil = activeConversation?.mutedUntil ?? null;
  useEffect(() => {
    if (!open || (view !== "thread" && view !== "thread-detail") || !activeConversationId) return;
    const supabase = createClient();
    const onMessageChange = (payload: {
      new: Record<string, unknown>;
      eventType?: string;
    }) => {
      const row = payload.new as {
        id?: string;
        sender_id: string;
        content: string;
        created_at?: string;
        message_kind?: string;
        payload?: { silent?: boolean };
        mention_user_ids?: string[];
        scheduled_for?: string | null;
        published_at?: string | null;
      };
      if (!row?.id) return;
      const unpublished = Boolean(row.scheduled_for && !row.published_at);
      if (unpublished && row.sender_id !== user.id) return;
      const muted =
        activeConversationMutedUntil &&
        new Date(activeConversationMutedUntil).getTime() > Date.now();
      const silent = Boolean(row.payload?.silent);
      const keywords = prefs?.keyword_alerts ?? [];
      const keywordHit = messageMatchesKeywords(row.content || "", keywords);
      const mentionHit = (row.mention_user_ids ?? []).includes(user.id);
      if (payload.eventType === "INSERT" && row.sender_id !== user.id && !unpublished) {
        if (!muted && !silent && !soundMuted) {
          playChatChime();
        }
        if (!muted && !silent && document.hidden && Notification.permission === "granted") {
          const prefix = mentionHit ? "@멘션 · " : keywordHit ? "키워드 · " : "";
          new Notification(activeConversationTitle, {
            body: `${prefix}${row.content || "새 첨부파일이 도착했어요."}`,
          });
        }
        if (!isNearBottomRef.current) {
          setIncomingWhileScrolled((count) => count + 1);
        } else {
          setTimeout(scrollToBottom, 50);
        }
        if (!document.hidden) {
          void supabase.rpc("mark_dm_conversation_read", {
            p_conversation_id: activeConversationId,
          });
        }
      }
      void fetchSingleMessage(activeConversationId, row.id);
      if (payload.eventType === "INSERT" && row.created_at) {
        setConversations((items) =>
          items
            .map((item) =>
              item.id === activeConversationId
                ? {
                    ...item,
                    unreadCount: 0,
                    updatedAt: row.created_at!,
                    lastMessage: {
                      id: row.id!,
                      conversation_id: activeConversationId,
                      content: row.content ?? "",
                      created_at: row.created_at!,
                      sender_id: row.sender_id,
                      message_kind: row.message_kind,
                    },
                  }
                : item,
            )
            .sort(
              (a, b) =>
                (b.pinnedAt ? 1 : 0) - (a.pinnedAt ? 1 : 0) ||
                b.updatedAt.localeCompare(a.updatedAt),
            ),
        );
      }
    };

    const channel = supabase
      .channel(`dm:${activeConversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "dm_messages",
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        onMessageChange,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "dm_messages",
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        onMessageChange,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "dm_conversation_members",
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        (payload) => {
          const updated = payload.new as { user_id?: string; last_read_at?: string | null };
          if (!updated?.user_id || !updated.last_read_at) return;
          setActiveConversation((current) => {
            if (!current || current.id !== activeConversationId) return current;
            return {
              ...current,
              members: current.members.map((m) =>
                m.id === updated.user_id
                  ? { ...m, last_read_at: updated.last_read_at ?? undefined }
                  : m,
              ),
            };
          });
          setConversations((items) =>
            items.map((item) =>
              item.id === activeConversationId
                ? {
                    ...item,
                    members: item.members.map((m) =>
                      m.id === updated.user_id
                        ? { ...m, last_read_at: updated.last_read_at ?? undefined }
                        : m,
                    ),
                  }
                : item,
            ),
          );
        },
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const data = payload as { userId?: string; nickname?: string } | undefined;
        if (!data?.userId || data.userId === user.id || !data.nickname) return;
        setTypingUsers((prev) => ({
          ...prev,
          [data.userId!]: { nickname: data.nickname!, expiresAt: Date.now() + 3400 },
        }));
      })
      .subscribe();
    threadChannelRef.current = channel;
    return () => {
      threadChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [
    activeConversationId,
    activeConversationMutedUntil,
    activeConversationTitle,
    fetchSingleMessage,
    open,
    prefs?.keyword_alerts,
    scrollToBottom,
    soundMuted,
    user.id,
    view,
  ]);

  // Cost-safe Global Inbox Realtime: single filtered channel capped to top 25 active rooms
  const inboxWatchIdsKey = useMemo(
    () =>
      conversations
        .slice(0, 25)
        .map((c) => c.id)
        .sort()
        .join(","),
    [conversations],
  );
  const conversationsRef = useRef(conversations);
  const openRef = useRef(open);
  const soundMutedRef = useRef(soundMuted);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  useEffect(() => {
    if (!isSupabaseConfigured() || !inboxWatchIdsKey) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`inbox:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "dm_messages",
          filter: `conversation_id=in.(${inboxWatchIdsKey})`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            conversation_id?: string;
            sender_id?: string;
            content?: string;
            created_at?: string;
            message_kind?: string;
            payload?: { silent?: boolean };
            mention_user_ids?: string[];
            scheduled_for?: string | null;
            published_at?: string | null;
          };
          if (!row?.id || !row.conversation_id || row.sender_id === user.id) return;
          if (row.scheduled_for && !row.published_at) return;
          if (openRef.current && activeConvIdRef.current === row.conversation_id) return;

          const conv = conversationsRef.current.find((c) => c.id === row.conversation_id);
          const muted = Boolean(
            conv?.mutedUntil && new Date(conv.mutedUntil).getTime() > Date.now(),
          );
          const silent = Boolean(row.payload?.silent);
          const mentionHit = (row.mention_user_ids ?? []).includes(user.id);

          setConversations((items) =>
            items
              .map((item) =>
                item.id === row.conversation_id
                  ? {
                      ...item,
                      unreadCount: item.unreadCount + 1,
                      mentionUnread: item.mentionUnread || mentionHit,
                      updatedAt: row.created_at ?? new Date().toISOString(),
                      lastMessage: {
                        id: row.id!,
                        conversation_id: row.conversation_id!,
                        content: row.content ?? "",
                        created_at: row.created_at ?? new Date().toISOString(),
                        sender_id: row.sender_id!,
                        message_kind: row.message_kind,
                      },
                    }
                  : item,
              )
              .sort(
                (a, b) =>
                  (b.pinnedAt ? 1 : 0) - (a.pinnedAt ? 1 : 0) ||
                  b.updatedAt.localeCompare(a.updatedAt),
              ),
          );

          roomCacheRef.current.delete(row.conversation_id);

          if (!muted && !silent) {
            if (!soundMutedRef.current) playChatChime();
            if (!openRef.current && conv) {
              setIncomingToast({
                conversationId: conv.id,
                title: conv.title,
                body: row.content?.trim() || "새 메시지가 도착했어요.",
              });
              window.setTimeout(() => {
                setIncomingToast((cur) =>
                  cur?.conversationId === conv.id ? null : cur,
                );
              }, 5200);
            }
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [inboxWatchIdsKey, user.id]);

  const panelTitle =
    view === "thread"
      ? (activeConversation?.title ?? "채팅")
      : view === "friends"
        ? "친구"
        : view === "new-group"
          ? "새 그룹채팅"
          : view === "topics"
            ? "스터디방"
            : view === "communities"
              ? "커뮤니티"
              : view === "bookmarks"
                ? "북마크"
                : view === "settings"
                  ? "채팅 설정"
                  : view === "vault"
                    ? "서랍"
                    : view === "gallery"
                      ? "미디어"
                      : view === "calendar"
                        ? "스터디 일정"
                        : view === "global-search"
                          ? "전체 검색"
                          : view === "thread-detail"
                            ? "스레드"
                            : "메시지";

  // 탭 전환 시 스크롤 영역을 맨 위로 맞춘다
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    panelRef.current?.querySelector(".chat-scroll-body")?.scrollTo(0, 0);
  }, [view, hubTab]);

  // 모바일/좁은 화면(<640px) 전체화면 시트일 때 뒷배경 스크롤을 완전히 잠근다.
  useEffect(() => {
    if (isFullscreen || !open) return;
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
  }, [isFullscreen, open]);

  // 채팅 패널 안(헤더·탭·경계 포함)에서 휠 스크롤이 뒷배경 페이지로 새어 나가는 현상을 차단한다.
  useEffect(() => {
    if (isFullscreen || !open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      const scrollable = target?.closest<HTMLElement>(
        ".chat-scroll-body, .chat-info-panel, .chat-sheet, textarea, [data-chat-scroll]",
      );
      if (scrollable && panel.contains(scrollable)) {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        const canScrollY = scrollable.scrollHeight > scrollable.clientHeight + 1;
        if (!canScrollY) {
          event.preventDefault();
          return;
        }
        const atTop = scrollable.scrollTop <= 0 && event.deltaY < 0;
        const atBottom =
          scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 &&
          event.deltaY > 0;
        if (atTop || atBottom) {
          event.preventDefault();
        }
        return;
      }
      // 헤더·탭 등 비스크롤 영역에서 휠할 때는 뒷배경 대신 해당 영역의 채팅 목록을 스크롤한다.
      const pane = target?.closest<HTMLElement>(".chat-split-left, .chat-split-right") ?? panel;
      const fallbackScroll =
        pane.querySelector<HTMLElement>(".chat-scroll-body") ??
        panel.querySelector<HTMLElement>(".chat-scroll-body");
      if (fallbackScroll && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
        fallbackScroll.scrollTop += event.deltaY;
        event.preventDefault();
      }
    };
    panel.addEventListener("wheel", onWheel, { passive: false });
    return () => panel.removeEventListener("wheel", onWheel);
  }, [isFullscreen, open, view, hubTab]);
  const hubView = view === "list" || view === "friends" || view === "topics" || view === "communities";
  const activeHubTab: "friends" | "list" | "topics" = splitMode
    ? hubTab
    : view === "friends" || view === "list" || view === "topics"
      ? view
      : hubTab;
  const selectHubTab = (next: "friends" | "list" | "topics") => {
    setHubTab(next);
    if (!splitMode) setView(next);
  };
  const hubTitle =
    activeHubTab === "friends"
      ? "친구"
      : activeHubTab === "topics"
        ? "스터디방"
        : "메시지";
  const threadPartnerOnline = Boolean(
    activeConversation?.otherUser && onlineById.has(activeConversation.otherUser.id),
  );
  const threadSubtitle =
    view === "thread" && activeConversation
      ? threadPartnerOnline
        ? "지금 접속 중"
        : activeConversation.kind === "topic"
          ? `스터디방 · ${activeConversation.members.length || 1}명`
          : activeConversation.isGroup
            ? `그룹 대화 · ${activeConversation.members.length}명`
            : "1:1 대화"
      : null;

  const hubOverflowItems = [
    { key: "search", label: "전체 검색 (⌘K)", icon: "search" as const, onClick: () => setView("global-search") },
    { key: "calendar", label: "스터디 일정", icon: "timer" as const, onClick: () => setView("calendar") },
    {
      key: "bookmarks",
      label: "북마크",
      icon: "bookmark" as const,
      onClick: () => {
        setView("bookmarks");
        void loadBookmarks();
      },
    },
    {
      key: "sound",
      label: soundMuted ? "알림음 켜기" : "알림음 끄기",
      icon: (soundMuted ? "volumeOff" : "volume") as "volume" | "volumeOff",
      onClick: toggleSoundMute,
    },
    { key: "settings", label: "채팅 설정", icon: "bell" as const, onClick: () => setView("settings") },
    { key: "profile", label: "내 프로필", icon: "friends" as const, onClick: () => setProfileId(user.id) },
    { key: "self", label: "나와의 채팅", icon: "note" as const, onClick: () => void openSelfChat() },
    { key: "group", label: "새 그룹", icon: "userPlus" as const, onClick: () => setView("new-group") },
  ];

  const threadOverflowItems = [
    {
      key: "inline-search",
      label: "대화 내 검색 (⌘F)",
      icon: "search" as const,
      onClick: () => setInlineSearchOpen(true),
    },
    {
      key: "select-mode",
      label: "메시지 다중 선택",
      icon: "checkSquare" as const,
      onClick: () => {
        setSelectMode(true);
        setSelectedMsgIds([]);
      },
    },
    {
      key: "info-panel",
      label: infoPanelOpen ? "방 정보 닫기" : "방 정보 · 미디어",
      icon: "info" as const,
      onClick: () => setInfoPanelOpen((v) => !v),
    },
    { key: "vault", label: "서랍 보관함", icon: "archive" as const, onClick: () => setView("vault") },
    { key: "gallery", label: "미디어", icon: "image" as const, onClick: () => setView("gallery") },
    { key: "calendar", label: "일정", icon: "timer" as const, onClick: () => setView("calendar") },
    { key: "study", label: "스터디 도구", icon: "spark" as const, onClick: () => setView("study") },
    {
      key: "export",
      label: "대화 내보내기",
      icon: "note" as const,
      onClick: () => void exportConversation("all"),
    },
    {
      key: "export-exam",
      label: "기출만 내보내기",
      icon: "book" as const,
      onClick: () => void exportConversation("exam"),
    },
    {
      key: "sound",
      label: soundMuted ? "알림음 켜기" : "알림음 끄기",
      icon: (soundMuted ? "volumeOff" : "volume") as "volume" | "volumeOff",
      onClick: toggleSoundMute,
    },
    ...(activeConversation
      ? [
          {
            key: "mute",
            label: activeConversation.mutedUntil ? "알림 켜기" : "알림 끄기",
            icon: (activeConversation.mutedUntil ? "bell" : "mute") as "bell" | "mute",
            onClick: () => void toggleMute(activeConversation),
          },
        ]
      : []),
    { key: "manage", label: "방 관리", icon: "friends" as const, onClick: () => setView("manage") },
  ];

  const expandToggleButton = !isFullscreen ? (
    <button
      type="button"
      onClick={toggleExpanded}
      aria-label={expanded ? "기본 크기로 축소" : "2단 분할로 확장"}
      title={expanded ? "기본 크기" : "2단 분할 확장"}
      className={`chat-icon-button chat-expand-btn chat-focus ${expanded ? "is-on" : ""}`}
    >
      <ChatGlyph name={expanded ? "collapse" : "expand"} />
    </button>
  ) : null;

  const fullscreenLinkButton = !isFullscreen ? (
    <Link
      href="/chat"
      onClick={() => setOpen(false)}
      aria-label="전체 화면 메신저로 열기"
      title="전체 화면 메신저 (/chat)"
      className="chat-icon-button chat-focus"
    >
      <ChatGlyph name="fullscreen" />
    </Link>
  ) : (
    <Link
      href="/"
      aria-label="봄기출 홈으로 돌아가기"
      title="봄기출 홈으로"
      className="chat-pill-btn chat-pill-btn--ghost chat-focus"
    >
      홈
    </Link>
  );

  const hubTopChrome = (
    <div className="chat-chrome-top chat-chrome-top--hub">
      <div className="chat-header chat-header--hub">
        <div className="chat-header__row">
          <div className="chat-header__title">
            <div className="chat-header__title-line">
              <h2 className="truncate font-display">{hubTitle}</h2>
              {activeHubTab === "friends" && onlineUsers.length > 0 ? (
                <span className="chat-header__pill chat-header__pill--live">
                  <i className="chat-live-dot" aria-hidden="true" />
                  접속 {onlineUsers.length}
                </span>
              ) : null}
              {activeHubTab === "list" && unreadTotal > 0 ? (
                <span className="chat-header__pill chat-header__pill--accent">
                  안 읽음 {unreadTotal}
                </span>
              ) : null}
              {activeHubTab === "topics" ? (
                <span className="chat-header__pill">{allTopicRooms.length}개 방</span>
              ) : null}
            </div>
          </div>
          <div className="chat-header__utilities">
            {activeHubTab === "friends" ? (
              <button
                type="button"
                onClick={() => setFriendSearchOpen((v) => !v)}
                aria-expanded={friendSearchOpen}
                aria-label="친구 찾기"
                title="친구 찾기"
                className={`chat-icon-button chat-focus ${friendSearchOpen ? "is-on" : ""}`}
              >
                <ChatGlyph name="search" />
              </button>
            ) : null}
            <OverflowMenu items={hubOverflowItems} />
            {!splitMode ? fullscreenLinkButton : null}
            {!splitMode ? expandToggleButton : null}
            {!splitMode && !isFullscreen ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="chat-icon-button chat-close chat-focus"
                aria-label="닫기"
              >
                <ChatGlyph name="close" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <nav className="chat-hub-nav" aria-label="채팅 메뉴">
        {(
          [
            ["friends", "친구", "friends"],
            ["list", "대화", "message"],
            ["topics", "스터디방", "study"],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => selectHubTab(key)}
            aria-current={activeHubTab === key ? "page" : undefined}
            className={`chat-hub-nav__item ${activeHubTab === key ? "is-active" : ""}`}
          >
            <ChatGlyph name={icon} />
            <span>{label}</span>
            {key === "friends" && incomingRequests.length > 0 ? (
              <span className="chat-nav-badge">{incomingRequests.length}</span>
            ) : null}
            {key === "list" && unreadTotal > 0 ? (
              <span className="chat-nav-badge">
                {unreadTotal > 99 ? "99+" : unreadTotal}
              </span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  );

  const inboxBody = (
    <div className="chat-inbox flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="chat-list-filters" role="group" aria-label="대화 폴더 필터">
        {(
          [
            ["all", "전체"],
            ["dm", "1:1"],
            ["topic", "스터디방"],
            ["unread", "안 읽음"],
            ["mention", "멘션"],
            ["archived", "보관"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setListFilter(key)}
            aria-pressed={listFilter === key}
            className={`chat-filter ${listFilter === key ? "is-active" : ""}`}
          >
            {label}
          </button>
        ))}
        <ChatKeywordButton
          keywords={prefs?.keyword_alerts ?? []}
          onOpenKeywords={() =>
            setSheet({ type: "keywords", value: (prefs?.keyword_alerts ?? []).join(", ") })
          }
        />
      </div>
      <div className="chat-scroll-body chat-conversation-list flex-1 overflow-y-auto">
        {visibleConversations.length ? (
          visibleConversations.map((conversation, index) => {
            const isOnlinePartner = Boolean(
              conversation.otherUser && onlineById.has(conversation.otherUser.id),
            );
            const isSelected = splitMode && activeConversation?.id === conversation.id && view === "thread";
            const savedDraft = draftsByRoom[conversation.id];
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => void openThread(conversation)}
                className={`chat-conversation-row ${conversation.unreadCount > 0 ? "is-unread" : ""} ${
                  isSelected ? "is-selected" : ""
                }`}
                style={{ animationDelay: `${Math.min(index, 7) * 24}ms` }}
              >
                <Avatar
                  nickname={conversation.title}
                  url={conversation.avatar_url}
                  size="lg"
                  online={isOnlinePartner}
                  onOpen={
                    conversation.otherUser
                      ? () => setProfileId(conversation.otherUser!.id)
                      : undefined
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="chat-conversation-name truncate font-display">
                        {conversation.title}
                      </p>
                      {conversation.kind === "topic" ? (
                        <span className="chat-inline-tag shrink-0">스터디</span>
                      ) : null}
                      {conversation.isGroup ? (
                        <span className="shrink-0 text-[11px] font-medium text-fog">
                          {conversation.members.length}
                        </span>
                      ) : null}
                      {conversation.mutedUntil ? (
                        <ChatGlyph name="mute" className="h-3.5 w-3.5 shrink-0 text-fog" />
                      ) : null}
                      {conversation.archivedAt ? (
                        <ChatGlyph name="archive" className="h-3.5 w-3.5 shrink-0 text-fog" />
                      ) : null}
                      {conversation.mentionUnread ? (
                        <span className="chat-inline-tag shrink-0">@</span>
                      ) : null}
                    </div>
                    {conversation.lastMessage ? (
                      <span className="chat-conversation-time">
                        {formatKstChatTime(conversation.lastMessage.created_at)}
                      </span>
                    ) : null}
                  </div>
                  <p className="chat-conversation-preview truncate font-display">
                    {savedDraft ? (
                      <>
                        <span className="mr-1 font-bold text-[var(--chat-danger)]">[임시저장]</span>
                        {savedDraft}
                      </>
                    ) : (
                      messagePreview(conversation.lastMessage)
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {conversation.unreadCount ? (
                    <span className="chat-unread-badge">
                      {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                    </span>
                  ) : null}
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={conversation.pinnedAt ? "채팅방 고정 해제" : "채팅방 상단 고정"}
                    title={conversation.pinnedAt ? "상단 고정 해제" : "상단 고정"}
                    onClick={(event) => {
                      event.stopPropagation();
                      void toggleConversationPin(conversation);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        void toggleConversationPin(conversation);
                      }
                    }}
                    className={`chat-row-pin chat-focus ${conversation.pinnedAt ? "is-pinned" : ""}`}
                  >
                    <ChatGlyph name="pin" className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })
        ) : listFilter === "archived" ? (
          <ChatEmptyState
            title="보관한 대화가 없어요"
            body="방 관리 메뉴에서 조용히 보관한 대화가 여기에 모여요."
          />
        ) : (
          <ChatEmptyState
            title="아직 대화가 없어요"
            body="스터디방에 들어가거나 친구와 가볍게 첫 인사를 나눠 보세요."
            actionLabel="스터디방 둘러보기"
            onAction={() => selectHubTab("topics")}
          />
        )}
      </div>
    </div>
  );

  const hasMoreMembers =
    memberTotalCount != null && memberDirectory.length < memberTotalCount;

  const friendsBody = (
    <div
      className="chat-scroll-body chat-directory min-h-0 flex-1 overflow-y-auto overscroll-contain"
      onScroll={(event) => {
        if (!hasMoreMembers || memberLoadingRef.current || searchQuery.trim()) return;
        const el = event.currentTarget;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 900) {
          void loadMemberDirectory(memberDirectory.length);
        }
      }}
    >
      {friendSearchOpen ? (
        <form
          className="chat-directory-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            void searchProfiles();
          }}
        >
          <ChatGlyph name="search" className="chat-directory-search__icon" />
          <input
            autoFocus
            type="search"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="아이디로 친구 찾기"
            aria-label="아이디로 친구 찾기"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="검색어 지우기"
              className="chat-directory-search__clear chat-focus"
            >
              <ChatGlyph name="close" className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </form>
      ) : null}

      {incomingRequests.length > 0 ? (
        <section aria-label="친구 요청">
          <div className="chat-section-head">
            <span className="chat-section-head__title">
              친구 요청
              <span className="chat-section-count">{incomingRequests.length}</span>
            </span>
          </div>
          <div className="space-y-2">
            {incomingRequests.map((friend) => {
              const profile = friend.requester;
              return (
                <div key={friend.id} className="chat-person-card chat-person-card--request">
                  <Avatar
                    nickname={profile.nickname}
                    url={profile.avatar_url}
                    onOpen={() => setProfileId(profile.id)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="chat-person-card__name">{profile.nickname}</p>
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      친구가 되고 싶어해요
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void respondFriend(friend.id, true)}
                      className="chat-pill-btn chat-pill-btn--primary chat-focus"
                    >
                      수락
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondFriend(friend.id, false)}
                      className="chat-pill-btn chat-pill-btn--ghost chat-focus"
                    >
                      거절
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {searchResults.length > 0 ? (
        <section aria-label="검색 결과">
          <div className="chat-section-head">
            <span className="chat-section-head__title">
              검색 결과
              <span className="chat-section-count">{searchResults.length}</span>
            </span>
          </div>
          <div className="chat-person-grid">
            {searchResults.map((profile) => {
              const isFriend = acceptedFriendIds.has(profile.id);
              const online = onlineById.has(profile.id);
              return (
                <div key={profile.id} className="chat-person-card">
                  <Avatar
                    nickname={profile.nickname}
                    url={profile.avatar_url}
                    online={online}
                    onOpen={() => setProfileId(profile.id)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="chat-person-card__name">{profile.nickname}</p>
                    {online ? <p className="chat-person-card__status">접속 중</p> : null}
                  </div>
                  {isFriend ? (
                    <button
                      type="button"
                      onClick={() => void startDirectChat(profile)}
                      className="chat-pill-btn chat-pill-btn--soft chat-focus"
                    >
                      메시지
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void sendFriendRequest(profile)}
                      className="chat-pill-btn chat-pill-btn--primary chat-focus"
                    >
                      <ChatGlyph name="userPlus" />
                      추가
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {!searchQuery.trim() ? (
        <>
          <section aria-label="내 프로필" className="chat-my-profile-card">
            <Avatar
              nickname={user.nickname}
              url={user.avatar_url}
              size="lg"
              online
              onOpen={() => setProfileId(user.id)}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-[14.5px] font-bold text-ink">
                  {user.nickname}
                </p>
                <span className="chat-inline-tag">나</span>
              </div>
              {editingMyStatus ? (
                <form
                  className="mt-1.5 flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveMyStatusMessage();
                  }}
                >
                  <input
                    autoFocus
                    value={myStatusDraft}
                    onChange={(e) => setMyStatusDraft(e.target.value)}
                    maxLength={80}
                    placeholder="오늘의 공부 다짐이나 상태…"
                    className="min-w-0 flex-1 px-2.5 py-1 text-[12px]"
                  />
                  <button type="submit" className="chat-pill-btn chat-pill-btn--primary">
                    저장
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMyStatus(false);
                      setMyStatusDraft(myStatusMessage);
                    }}
                    className="chat-pill-btn chat-pill-btn--ghost"
                  >
                    취소
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMyStatusDraft(myStatusMessage);
                    setEditingMyStatus(true);
                  }}
                  className="mt-0.5 block max-w-full truncate text-left text-[12px] text-fog hover:text-[var(--chat-accent-strong)]"
                >
                  {myStatusMessage || "상태 메시지 입력하기 · 오늘의 목표를 적어보세요"}
                </button>
              )}
            </div>
            {!editingMyStatus ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void openSelfChat()}
                  className="chat-pill-btn chat-pill-btn--soft chat-focus"
                  title="나와의 채팅 열기"
                >
                  <ChatGlyph name="note" />
                  메모
                </button>
              </div>
            ) : null}
          </section>

          <section aria-label="지금 접속 중">
            <div className="chat-section-head">
              <span className="chat-section-head__title">
                <i className="chat-live-dot" aria-hidden="true" />
                지금 접속 중
                <span className="chat-section-count">{onlineUsers.length}</span>
              </span>
              {onlineUsers.length > 0 ? (
                <span className="chat-section-hint">눌러서 바로 대화</span>
              ) : null}
            </div>
            {onlineUsers.length ? (
              <div className="chat-presence-strip">
                {onlineUsers.map((online) => (
                  <button
                    key={online.user_id}
                    type="button"
                    onClick={() =>
                      void startDirectChat({
                        id: online.user_id,
                        nickname: online.nickname,
                        avatar_url: online.avatar_url ?? null,
                      })
                    }
                    className="chat-presence-card chat-focus"
                  >
                    <Avatar
                      nickname={online.nickname}
                      url={online.avatar_url}
                      size="md"
                      online
                      onOpen={() => setProfileId(online.user_id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="chat-presence-card__name">{online.nickname}</span>
                      <span className="chat-presence-card__status">접속 중</span>
                    </span>
                    <span className="chat-presence-card__tag" aria-hidden="true">
                      <ChatGlyph name="message" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="chat-card px-4 py-4 text-center text-[12.5px] text-fog">
                지금 접속 중인 사용자가 없어요.
              </div>
            )}
          </section>

          {acceptedFriends.length ? (
            <section aria-label="내 친구">
              <div className="chat-section-head">
                <span className="chat-section-head__title">
                  내 친구
                  <span className="chat-section-count">{acceptedFriends.length}</span>
                </span>
              </div>
              <div className="chat-person-grid">
                {acceptedFriends.map((friend) => {
                  const profile = friendProfile(friend);
                  const online = onlineById.has(profile.id);
                  return (
                    <div key={friend.id} className="chat-person-card">
                      <Avatar
                        nickname={profile.nickname}
                        url={profile.avatar_url}
                        online={online}
                        onOpen={() => setProfileId(profile.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="chat-person-card__name">{profile.nickname}</p>
                        {profile.status_message ? (
                          <p className="truncate text-[11.5px] text-fog">
                            {profile.status_message}
                          </p>
                        ) : online ? (
                          <p className="chat-person-card__status">접속 중</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => void startDirectChat(profile)}
                        className="chat-pill-btn chat-pill-btn--soft chat-focus"
                      >
                        <ChatGlyph name="message" />
                        메시지
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section aria-label="전체 회원">
            <div className="chat-section-head">
              <span className="chat-section-head__title">
                전체 회원
                <span className="chat-section-count">
                  {(memberTotalCount != null ? memberTotalCount + 1 : memberDirectory.length).toLocaleString("ko-KR")}
                </span>
              </span>
              <span className="chat-section-hint">접속 중 우선 · 내 친구 제외</span>
            </div>
            {nonFriendMembers.length ? (
              <>
                <div className="chat-person-grid">
                  {nonFriendMembers.map((profile) => {
                    const online = onlineById.has(profile.id);
                    return (
                      <div key={profile.id} className="chat-person-card">
                        <Avatar
                          nickname={profile.nickname}
                          url={profile.avatar_url}
                          online={online}
                          onOpen={() => setProfileId(profile.id)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="chat-person-card__name">{profile.nickname}</p>
                          {online ? <p className="chat-person-card__status">접속 중</p> : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void sendFriendRequest(profile)}
                          className="chat-pill-btn chat-pill-btn--primary chat-focus"
                        >
                          <ChatGlyph name="userPlus" />
                          친구
                        </button>
                      </div>
                    );
                  })}
                </div>
                {memberLoadingMore ? (
                  <p className="py-4 text-center text-[12px] text-fog">
                    회원 목록 이어서 불러오는 중…
                  </p>
                ) : null}
              </>
            ) : (
              <div className="chat-card px-4 py-8 text-center text-[13px] text-fog">
                표시할 새 회원이 없어요.
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );

  const topicsBody = (
    <div className="chat-scroll-body chat-room-directory min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="chat-topic-toolbar">
        <div className="relative">
          <ChatGlyph name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
          <input
            type="search"
            value={topicSearch}
            onChange={(e) => setTopicSearch(e.target.value)}
            placeholder="과목·스터디방 빠르게 찾기"
            aria-label="스터디방 검색"
            className="w-full py-2 pl-10 pr-8 text-[13px]"
          />
          {topicSearch ? (
            <button
              type="button"
              onClick={() => setTopicSearch("")}
              aria-label="검색어 지우기"
              className="chat-directory-search__clear chat-focus top-1/2 -translate-y-1/2"
            >
              <ChatGlyph name="close" className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <div className="chat-topic-chips" role="group" aria-label="스터디방 분류">
          {(
            [
              ["all", "전체"],
              ["joined", "참여 중"],
              ["channel", "공식 채널"],
              ["public", "공무원"],
              ["license", "자격증"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTopicFilter(key)}
              aria-pressed={topicFilter === key}
              className={`chat-filter ${topicFilter === key ? "is-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {topicsLoading ? (
        <p className="py-12 text-center text-[13px] text-fog">불러오는 중...</p>
      ) : filteredTopicRooms.length ? (
        <div className="chat-room-grid">
          {filteredTopicRooms.map((room) => (
            <button
              key={room.topic_key}
              type="button"
              onClick={() => void openTopicRoom(room.topic_key)}
              className="chat-room-card chat-focus"
            >
              <div className="chat-room-card__top">
                <span className="chat-room-icon">
                  <ChatGlyph name="study" />
                </span>
                <span className={`chat-room-action ${room.joined ? "is-joined" : ""}`}>
                  {room.joined ? "열기" : "입장"}
                  <ChatGlyph name="arrowRight" className="h-3 w-3" />
                </span>
              </div>
              <div className="w-full">
                <b className="flex flex-wrap items-center gap-1.5 font-display text-ink">
                  <span>{room.topic_label || room.title}</span>
                  {room.posting_mode === "admin_only" ? (
                    <span className="chat-inline-tag">채널</span>
                  ) : null}
                </b>
                <small>
                  {room.member_count ? `${room.member_count}명 참여` : "공개 스터디"}
                  {room.joined ? " · 참여 중" : ""}
                  {room.gate_subject ? " · 관련 과목" : ""}
                </small>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <ChatEmptyState
          title="조건에 맞는 스터디방이 없어요"
          body="다른 분류를 선택하거나 검색어를 지워 보세요."
          actionLabel="필터 초기화"
          onAction={() => {
            setTopicFilter("all");
            setTopicSearch("");
          }}
        />
      )}
    </div>
  );

  const detailHeader = (
    <div className="chat-chrome-top">
      <div className="chat-header">
        <div className="chat-header__row">
          {!splitMode || view !== "thread" ? <ChatBackButton onClick={goBack} /> : null}
          {view === "thread" ? (
            <Avatar
              nickname={activeConversation?.title ?? "채팅"}
              url={activeConversation?.avatar_url}
              size="md"
              online={threadPartnerOnline}
              onOpen={
                activeConversation?.otherUser
                  ? () => setProfileId(activeConversation.otherUser!.id)
                  : undefined
              }
            />
          ) : null}
          <div className="chat-header__title">
            <div className="chat-header__title-line">
              <h2 className="truncate font-display">{panelTitle}</h2>
            </div>
            {threadSubtitle ? (
              <p className={`chat-header__sub ${threadPartnerOnline ? "chat-header__sub--online" : ""}`}>
                {threadPartnerOnline ? <i className="chat-live-dot" aria-hidden="true" /> : null}
                {threadSubtitle}
              </p>
            ) : null}
          </div>

          <div className="chat-header__utilities">
            {view === "thread" ? (
              <>
                <button
                  type="button"
                  onClick={() => setInlineSearchOpen((v) => !v)}
                  aria-label="대화 내 검색"
                  title="대화 내 검색 (⌘F)"
                  className={`chat-icon-button chat-focus ${inlineSearchOpen ? "is-on" : ""}`}
                >
                  <ChatGlyph name="search" />
                </button>
                {splitMode ? (
                  <button
                    type="button"
                    onClick={() => setInfoPanelOpen((v) => !v)}
                    aria-label="방 정보 패널 열기/닫기"
                    title="방 정보 · 미디어 · 서랍"
                    className={`chat-icon-button chat-focus ${infoPanelOpen ? "is-on" : ""}`}
                  >
                    <ChatGlyph name="info" />
                  </button>
                ) : null}
                <ChatHeaderAction onClick={() => void doCheckin()} primary>
                  <ChatGlyph name="check" className="h-3.5 w-3.5" />
                  인증
                </ChatHeaderAction>
                <OverflowMenu items={threadOverflowItems} />
              </>
            ) : null}
            {fullscreenLinkButton}
            {expandToggleButton}
            {!isFullscreen ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="chat-icon-button chat-close chat-focus"
                aria-label="닫기"
              >
                <ChatGlyph name="close" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  const detailBody = (
    <>
      {view === "new-group" ? (
        <div className="chat-scroll-body flex-1 overflow-y-auto p-5">
          <label className="chat-label block">그룹 이름</label>
          <input
            value={groupTitle}
            onChange={(event) => setGroupTitle(event.target.value)}
            maxLength={40}
            placeholder="예: 경찰학 스터디"
            className="mt-2 w-full px-3.5 py-2.5 text-[13.5px]"
          />
          <p className="chat-label mb-2 mt-5">친구 선택 · 최소 2명</p>
          <div className="chat-card overflow-hidden">
            {acceptedFriends.map((friend) => {
              const profile = friendProfile(friend);
              const checked = groupMembers.includes(profile.id);
              return (
                <label
                  key={friend.id}
                  className="flex cursor-pointer items-center gap-3 border-b border-[var(--chat-border)] px-3.5 py-2.5 transition-colors last:border-0 hover:bg-[var(--chat-surface-soft)]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    className="h-4 w-4 rounded accent-[var(--chat-accent)]"
                    onChange={() =>
                      setGroupMembers((items) =>
                        checked
                          ? items.filter((id) => id !== profile.id)
                          : [...items, profile.id],
                      )
                    }
                  />
                  <Avatar nickname={profile.nickname} url={profile.avatar_url} size="sm" />
                  <span className="text-[13.5px] font-semibold text-ink">{profile.nickname}</span>
                </label>
              );
            })}
            {acceptedFriends.length === 0 ? (
              <p className="p-6 text-center text-[12.5px] text-fog">먼저 친구를 추가해주세요.</p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={loading || groupTitle.trim().length < 2 || groupMembers.length < 2}
            onClick={() => void createGroup()}
            className="chat-primary chat-focus mt-5 w-full text-[13.5px]"
          >
            {loading ? "만드는 중..." : `그룹채팅 만들기 (${groupMembers.length}명 선택)`}
          </button>
        </div>
      ) : null}

      {view === "search" ? (
        <div className="chat-scroll-body flex-1 overflow-y-auto p-5">
          <div className="relative">
            <ChatGlyph name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
            <input
              autoFocus
              value={messageSearch}
              onChange={(event) => setMessageSearch(event.target.value)}
              placeholder="메시지·작성자·파일 검색"
              className="w-full py-2.5 pl-10 pr-4 text-[13.5px]"
            />
          </div>
          <div className="mt-3 space-y-2">
            {messages
              .filter((message) =>
                `${message.author.nickname} ${message.content} ${message.attachments.map((item) => item.file_name).join(" ")}`
                  .toLowerCase()
                  .includes(messageSearch.toLowerCase()),
              )
              .map((message) => (
                <button
                  key={message.id}
                  type="button"
                  onClick={() => setView("thread")}
                  className="chat-card block w-full p-3.5 text-left transition-all hover:border-[var(--chat-accent-ring)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[12.5px] text-ink">{message.author.nickname}</b>
                    <small className="chat-msg-meta">{formatKstChatTime(message.created_at)}</small>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12.5px] text-smoke">
                    {message.content ||
                      message.attachments.map((item) => item.file_name).join(", ")}
                  </p>
                </button>
              ))}
          </div>
        </div>
      ) : null}

      {view === "study" ? (
        <div className="chat-scroll-body flex-1 overflow-y-auto p-5">
          <div
            className="rounded-3xl p-5 text-white shadow-[var(--chat-shadow-accent)]"
            style={{ background: "var(--chat-accent-grad)" }}
          >
            <p className="text-[11px] font-semibold tracking-wider text-white/75">STUDY ROOM</p>
            <h3 className="mt-1 text-lg font-bold tracking-tight">{activeConversation?.title}</h3>
            <p className="mt-2 text-[13px] text-white/85">
              공지·일정·목표·인증·투표를 채팅방에 깔끔하게 고정하세요.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {[
              ["notice", "📌", "공지"],
              ["schedule", "📅", "일정"],
              ["goal", "🎯", "목표"],
              ["checkin", "✅", "인증"],
              ["poll", "📊", "투표"],
              ["weekly", "🔁", "주간"],
              ["timer", "⏱", "타이머"],
            ].map(([kind, icon, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => setStudyKind(kind)}
                className={`rounded-2xl border p-2.5 text-center transition-all ${
                  studyKind === kind
                    ? "border-transparent text-white shadow-[var(--chat-shadow-accent)]"
                    : "border-[var(--chat-border)] bg-[var(--chat-surface)] text-ink hover:border-[var(--chat-accent-ring)]"
                }`}
                style={studyKind === kind ? { background: "var(--chat-accent-grad)" } : undefined}
              >
                <span className="block text-lg">{icon}</span>
                <small className="mt-0.5 block text-[11px] font-semibold">{label}</small>
              </button>
            ))}
          </div>
          <input
            value={studyTitle}
            onChange={(event) => setStudyTitle(event.target.value)}
            placeholder="내용을 입력하세요"
            className="mt-4 w-full px-4 py-3 text-[13.5px]"
          />
          {studyKind === "schedule" ? (
            <div className="mt-2 space-y-2">
              <input
                type="datetime-local"
                value={studyDueAt}
                onChange={(e) => setStudyDueAt(e.target.value)}
                className="w-full px-4 py-2.5 text-[13.5px]"
              />
              <input
                value={studyPlace}
                onChange={(e) => setStudyPlace(e.target.value)}
                placeholder="장소 (선택)"
                className="w-full px-4 py-2.5 text-[13.5px]"
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void createStudyTool()}
            disabled={!studyTitle.trim()}
            className="chat-primary chat-focus mt-3 w-full text-[13.5px]"
          >
            채팅방에 만들기
          </button>
          <div className="chat-card mt-4 p-4">
            <p className="chat-label">시험 D-day · 목표</p>
            <input
              type="date"
              value={studyDdayDraft || (activeConversation?.study_dday ?? "")}
              onChange={(e) => setStudyDdayDraft(e.target.value)}
              className="mt-2 w-full px-3.5 py-2 text-[13px]"
            />
            <input
              value={studyGoalDraft || (activeConversation?.study_goal ?? "")}
              onChange={(e) => setStudyGoalDraft(e.target.value)}
              placeholder="예: 민법 매일 40문항"
              className="mt-2 w-full px-3.5 py-2 text-[13px]"
            />
            <button
              type="button"
              onClick={() =>
                void saveStudyMeta(
                  studyDdayDraft || activeConversation?.study_dday || "",
                  studyGoalDraft || activeConversation?.study_goal || "",
                )
              }
              className="chat-primary chat-focus mt-3 w-full text-[13px]"
            >
              D-day·목표 저장
            </button>
          </div>
          <button
            type="button"
            onClick={() => void requestDesktopNotifications()}
            className="chat-card chat-focus mt-3 flex w-full items-center justify-center gap-2 py-3 text-[13px] font-semibold text-ink hover:border-[var(--chat-accent-ring)]"
          >
            <ChatGlyph name="bell" className="h-4 w-4 text-[var(--chat-accent)]" />
            새 메시지 알림 켜기
          </button>
        </div>
      ) : null}

      {view === "manage" ? (
        <div className="chat-scroll-body flex-1 overflow-y-auto p-5">
          <div className="chat-card p-5">
            <h3 className="text-[15px] font-bold text-ink">방 관리</h3>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSheet({ type: "rename", value: activeConversation?.title ?? "" })}
                className="chat-pill-btn chat-pill-btn--ghost chat-focus"
              >
                이름 변경
              </button>
              <button
                type="button"
                onClick={() =>
                  setSheet({
                    type: "slow",
                    value: String(activeConversation?.slow_mode_seconds ?? 0),
                  })
                }
                className="chat-pill-btn chat-pill-btn--ghost chat-focus"
              >
                느린 채팅
              </button>
              {activeConversation ? (
                <>
                  <button
                    type="button"
                    onClick={() => void toggleMute(activeConversation)}
                    className="chat-pill-btn chat-pill-btn--ghost chat-focus"
                  >
                    {activeConversation.mutedUntil ? "알림 켜기" : "알림 끄기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleArchive(activeConversation)}
                    className="chat-pill-btn chat-pill-btn--ghost chat-focus"
                  >
                    {activeConversation.archivedAt ? "보관 해제" : "보관"}
                  </button>
                </>
              ) : null}
            </div>
          </div>
          <div className="chat-section-head">
            <span className="chat-section-head__title">
              참여자
              <span className="chat-section-count">{activeConversation?.members.length ?? 0}</span>
            </span>
          </div>
          <div className="chat-card overflow-hidden">
            {activeConversation?.members.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 border-b border-[var(--chat-border)] px-4 py-3 last:border-0"
              >
                <Avatar
                  nickname={member.nickname}
                  url={member.avatar_url}
                  size="sm"
                  online={onlineById.has(member.id)}
                  onOpen={() => setProfileId(member.id)}
                />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">
                  {member.nickname}
                </span>
                <small className="rounded-full bg-[var(--chat-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-smoke">
                  {member.role}
                </small>
                {member.id !== user.id && member.role !== "owner" ? (
                  <button
                    type="button"
                    onClick={() => void manageGroup("remove", member.id)}
                    className="text-[11px] font-semibold text-[var(--chat-danger)] hover:underline"
                  >
                    내보내기
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {view === "communities" ? (
        <div className="chat-scroll-body chat-community-directory flex-1 overflow-y-auto">
          <div className="chat-section-head">
            <span className="chat-section-head__title">시험 트랙별 커뮤니티</span>
          </div>
          {topicsLoading ? (
            <p className="py-12 text-center text-[13px] text-fog">불러오는 중...</p>
          ) : (
            <div className="space-y-3">
              {COMMUNITY_HOME_GROUPS.map((group) => {
                const rooms = topicRooms.filter((r) =>
                  (group.topicKeys as readonly string[]).includes(r.topic_key),
                );
                const openGroup = communityScope === group.scope;
                return (
                  <div key={group.scope} className="chat-community-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setCommunityScope(openGroup ? null : group.scope)}
                      aria-expanded={openGroup}
                      className="chat-community-toggle flex w-full items-center justify-between text-left"
                    >
                      <span className="chat-room-icon">
                        <ChatGlyph name="community" />
                      </span>
                      <span>
                        <b className="block font-display text-ink">{group.label}</b>
                        <small>{group.blurb}</small>
                      </span>
                      <span className="chat-room-action">
                        {openGroup ? "접기" : `${rooms.length || group.topicKeys.length}곳`}
                      </span>
                    </button>
                    {openGroup ? (
                      <div className="mx-3 mb-3 space-y-1 rounded-2xl bg-[var(--chat-canvas)] p-2">
                        {(rooms.length
                          ? rooms
                          : group.topicKeys.map((key) => {
                              const teaser = TOPIC_TEASERS.find((t) => t.key === key);
                              return {
                                topic_key: key,
                                topic_label: teaser?.label ?? key,
                                title: teaser?.label ?? key,
                                member_count: 0,
                                joined: false,
                                posting_mode: key.startsWith("channel-") ? "admin_only" : null,
                              };
                            })
                        ).map((room) => (
                          <button
                            key={room.topic_key}
                            type="button"
                            onClick={() => void openTopicRoom(room.topic_key)}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-[var(--chat-accent-soft)]"
                          >
                            <span className="text-[12.5px] font-semibold text-ink">
                              {room.topic_label || room.title}
                              {room.posting_mode === "admin_only" ? (
                                <span className="ml-1.5 text-[10.5px] text-[var(--chat-accent-strong)]">
                                  · 채널
                                </span>
                              ) : null}
                            </span>
                            <span className="text-[11.5px] font-semibold text-[var(--chat-accent-strong)]">
                              {room.joined ? "열기" : "입장"}
                            </span>
                          </button>
                        ))}
                        <a
                          href={communityBaseHref(group.scope as CommunityScope)}
                          className="block px-3 py-2 text-[11.5px] font-semibold text-[var(--chat-accent-strong)] hover:underline"
                        >
                          게시판 커뮤니티 →
                        </a>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {view === "bookmarks" ? (
        <div className="chat-scroll-body flex-1 overflow-y-auto p-5">
          <div className="mb-4 flex flex-wrap gap-1.5">
            {(
              [
                ["all", "전체"],
                ["inbox", "미분류"],
                ...bookmarkFolders.map((f) => [f.id, f.name] as const),
              ] as Array<[string, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBookmarkFolderFilter(id as typeof bookmarkFolderFilter)}
                className={`chat-filter ${bookmarkFolderFilter === id ? "is-active" : ""}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSheet({ type: "new-folder", name: "" })}
              className="chat-pill-btn chat-pill-btn--soft chat-focus"
            >
              + 폴더
            </button>
          </div>
          {bookmarkRows.length ? (
            <div className="space-y-2">
              {bookmarkRows.map((message) => (
                <button
                  key={message.id}
                  type="button"
                  onClick={() => {
                    const conv = conversations.find((c) => c.id === message.conversation_id);
                    if (conv) void openThread(conv);
                  }}
                  className="chat-card block w-full p-3.5 text-left transition-all hover:border-[var(--chat-accent-ring)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[12.5px] text-ink">{message.author.nickname}</b>
                    <small className="chat-msg-meta">{formatKstChatTime(message.created_at)}</small>
                  </div>
                  <p className="mt-1 line-clamp-3 text-[12.5px] text-smoke">
                    {message.content || message.message_kind}
                  </p>
                  {message.bookmark_folder_id ? (
                    <span className="chat-inline-tag mt-2">
                      {bookmarkFolders.find((f) => f.id === message.bookmark_folder_id)?.name ??
                        "폴더"}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : (
            <ChatEmptyState
              title="저장한 메시지가 없어요"
              body="기억해 두고 싶은 메시지 메뉴에서 ☆를 눌러 보관해 보세요."
            />
          )}
        </div>
      ) : null}

      {view === "vault" && activeConversation ? (
        <ChatRoomVault
          conversationId={activeConversation.id}
          onOpenMessage={(messageId) => {
            setView("thread");
            const el = document.getElementById(`dm-msg-${messageId}`);
            el?.scrollIntoView({
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
              block: "center",
            });
          }}
        />
      ) : null}

      {view === "gallery" && activeConversation ? (
        <ChatMediaGallery conversationId={activeConversation.id} />
      ) : null}

      {view === "calendar" ? (
        <ChatStudyCalendar conversationId={activeConversation?.id ?? null} />
      ) : null}

      {view === "global-search" ? (
        <ChatGlobalSearch
          initialQuery={globalSearchQuery}
          onOpenConversation={async (id) => {
            await refreshConversations();
            const c = conversations.find((x) => x.id === id);
            if (c) void openThread(c);
            else {
              setActiveConversation({
                id,
                title: "대화",
                isGroup: false,
                avatar_url: null,
                members: [],
                otherUser: null,
                lastMessage: null,
                unreadCount: 0,
                updatedAt: "",
              });
              setView("thread");
              void loadMessages(id);
              void loadPinnedList(id);
            }
          }}
        />
      ) : null}

      {view === "settings" ? (
        <div className="chat-scroll-body flex-1 space-y-3 overflow-y-auto p-5">
          <div className="chat-card p-4">
            <p className="chat-label mb-2.5">알림 키워드</p>
            <ChatKeywordButton
              keywords={prefs?.keyword_alerts ?? []}
              onOpenKeywords={() =>
                setSheet({
                  type: "keywords",
                  value: (prefs?.keyword_alerts ?? []).join(", "),
                })
              }
            />
          </div>
          <button
            type="button"
            onClick={toggleSoundMute}
            className="chat-card chat-focus flex w-full items-center justify-between px-4 py-3.5 text-[13.5px] font-semibold text-ink hover:border-[var(--chat-accent-ring)]"
          >
            <span className="flex items-center gap-2">
              <ChatGlyph name={soundMuted ? "volumeOff" : "volume"} className="h-4 w-4 text-[var(--chat-accent)]" />
              새 메시지 알림음
            </span>
            <span className="chat-inline-tag">{soundMuted ? "꺼짐" : "켜짐"}</span>
          </button>
          <button
            type="button"
            onClick={() => void requestDesktopNotifications()}
            className="chat-card chat-focus flex w-full items-center justify-center gap-2 py-3.5 text-[13.5px] font-semibold text-ink hover:border-[var(--chat-accent-ring)]"
          >
            <ChatGlyph name="bell" className="h-4 w-4 text-[var(--chat-accent)]" />
            브라우저 알림 켜기
          </button>
        </div>
      ) : null}

      {view === "thread" || view === "thread-detail" ? (
        <div className="chat-thread-canvas relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {view === "thread-detail" && threadRoot ? (
            <div className="chat-pin-ribbon">
              <p className="text-[11.5px] font-bold text-[var(--chat-accent-strong)]">
                스레드
                {(replyCountById[threadRootId ?? ""] ?? 0) > 0
                  ? ` · 답글 ${replyCountById[threadRootId ?? ""]}개`
                  : " · 첫 답글을 남겨 보세요"}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[12px] text-smoke">
                {threadRoot.content || threadRoot.message_kind || "원문 메시지"}
              </p>
            </div>
          ) : null}

          {view === "thread" &&
          (pinnedList.length > 0 ||
            activeConversation?.pinned_message_id ||
            activeConversation?.study_dday ||
            activeConversation?.study_goal) ? (
            <div className="chat-pin-ribbon">
              {pinnedList.length > 0 || activeConversation?.pinned_message_id ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setPinnedListOpen((v) => !v)}
                    className="flex w-full items-center gap-2 text-left"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--chat-accent-soft)] text-[var(--chat-accent-strong)]">
                      <ChatGlyph name="pin" className="h-3.5 w-3.5" />
                    </span>
                    <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink">
                      고정 {Math.max(pinnedList.length, activeConversation?.pinned_message_id ? 1 : 0)}
                      {!pinnedListOpen
                        ? ` · ${(
                            pinnedList[0]?.content ||
                            pinnedBanner?.content ||
                            messages.find((m) => m.id === activeConversation?.pinned_message_id)
                              ?.content ||
                            "고정된 공지"
                          ).slice(0, 40)}`
                        : ""}
                    </p>
                    <span className="text-[11px] font-semibold text-[var(--chat-accent-strong)]">
                      {pinnedListOpen ? "접기" : "목록"}
                    </span>
                  </button>
                  {pinnedListOpen ? (
                    <ul className="mt-2 space-y-1">
                      {(pinnedList.length
                        ? pinnedList
                        : activeConversation?.pinned_message_id
                          ? [
                              {
                                message_id: activeConversation.pinned_message_id,
                                content:
                                  pinnedBanner?.content ||
                                  messages.find(
                                    (m) => m.id === activeConversation.pinned_message_id,
                                  )?.content ||
                                  "고정된 공지",
                                message_kind: "text",
                                pinned_at: "",
                              },
                            ]
                          : []
                      ).map((pin) => (
                        <li
                          key={pin.message_id}
                          className="flex items-center gap-2 rounded-xl bg-[var(--chat-surface-soft)] px-2.5 py-1.5"
                        >
                          <button
                            type="button"
                            className="min-w-0 flex-1 truncate text-left text-[11.5px] text-ink"
                            onClick={() => {
                              const el = document.getElementById(`dm-msg-${pin.message_id}`);
                              el?.scrollIntoView({
                                behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                                  .matches
                                  ? "auto"
                                  : "smooth",
                                block: "center",
                              });
                              setPinnedListOpen(false);
                            }}
                          >
                            {pin.content || pin.message_kind || "고정 메시지"}
                          </button>
                          <button
                            type="button"
                            className="shrink-0 text-[11px] font-medium text-fog hover:text-ink"
                            onClick={() => {
                              const msg =
                                messages.find((m) => m.id === pin.message_id) ??
                                ({
                                  id: pin.message_id,
                                  content: pin.content,
                                } as DmMessage);
                              void pinMessage(msg);
                            }}
                          >
                            해제
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
              {activeConversation?.study_dday || activeConversation?.study_goal ? (
                <div
                  className={`flex flex-wrap items-center gap-1.5 ${
                    pinnedList.length || activeConversation?.pinned_message_id ? "mt-2" : ""
                  }`}
                >
                  {activeConversation?.study_dday ? (
                    <span className="chat-inline-tag">
                      시험 D-day · {activeConversation.study_dday}
                    </span>
                  ) : null}
                  {activeConversation?.study_goal ? (
                    <span className="rounded-full bg-[var(--chat-surface-soft)] px-2.5 py-0.5 text-[10.5px] font-semibold text-smoke">
                      목표 · {activeConversation.study_goal}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {inlineSearchOpen ? (
            <ChatThreadSearchBar
              query={inlineSearchQuery}
              onChange={(val) => {
                setInlineSearchQuery(val);
                setInlineSearchIdx(0);
              }}
              matchCount={inlineSearchMatches.length}
              activeIndex={
                inlineSearchMatches.length > 0
                  ? ((inlineSearchIdx % inlineSearchMatches.length) + inlineSearchMatches.length) %
                    inlineSearchMatches.length
                  : 0
              }
              onPrev={() => setInlineSearchIdx((i) => i - 1)}
              onNext={() => setInlineSearchIdx((i) => i + 1)}
              onClose={() => {
                setInlineSearchOpen(false);
                setInlineSearchQuery("");
                setInlineSearchIdx(0);
              }}
            />
          ) : null}

          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              ref={threadScrollRef}
              onScroll={(event) => {
                const el = event.currentTarget;
                const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
                isNearBottomRef.current = nearBottom;
                setShowScrollDown(!nearBottom);
                if (nearBottom && incomingWhileScrolled > 0) setIncomingWhileScrolled(0);
                if (el.scrollTop < 120 && hasOlderMessages && !loadingOlderRef.current) {
                  void loadOlderMessages();
                }
              }}
              className="chat-scroll-body flex-1 overflow-y-auto px-4 py-4"
            >
              {loadingOlder ? (
                <p className="mb-3 text-center text-[11.5px] text-fog">이전 메시지 불러오는 중…</p>
              ) : hasOlderMessages && !loading ? (
                <div className="mb-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void loadOlderMessages()}
                    className="chat-pill-btn chat-pill-btn--ghost text-[11px]"
                  >
                    이전 메시지 더 보기
                  </button>
                </div>
              ) : null}
              {activeConversation?.isGroup ? (
                <p className="mb-2 text-center text-[11px] text-fog">
                  {activeConversation.members.map((member) => member.nickname).join(" · ")}
                </p>
              ) : null}
              {loading ? (
                <p className="py-10 text-center text-[13px] text-fog">불러오는 중...</p>
              ) : visibleMessages.length ? (
                visibleMessages.map((message, index) => {
                  const prev = index > 0 ? visibleMessages[index - 1] : null;
                  const next = index < visibleMessages.length - 1 ? visibleMessages[index + 1] : null;
                  const curDay = kstDayKey(message.created_at);
                  const prevDay = prev ? kstDayKey(prev.created_at) : "";
                  const nextDay = next ? kstDayKey(next.created_at) : "";
                  const showDateDivider = Boolean(curDay && curDay !== prevDay);
                  const showUnreadDivider = Boolean(unreadAnchorId && message.id === unreadAnchorId);

                  const isGroupable = (a: DmMessage | null, b: DmMessage | null, sameDay: boolean) => {
                    if (!a || !b || !sameDay) return false;
                    if (a.deleted_at || b.deleted_at) return false;
                    if (a.message_kind === "system" || b.message_kind === "system") return false;
                    if (a.sender_id !== b.sender_id) return false;
                    const diff = Math.abs(
                      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
                    );
                    return diff <= 2 * 60 * 1000;
                  };

                  const groupedWithPrev =
                    !showDateDivider && !showUnreadDivider && isGroupable(prev, message, curDay === prevDay);
                  const groupedWithNext = isGroupable(message, next, curDay === nextDay);

                  const otherMembersCount = Math.max(
                    0,
                    (activeConversation?.members.length ?? 1) - 1,
                  );
                  const readCount =
                    message.sender_id === user.id
                      ? (activeConversation?.members.filter(
                          (member) =>
                            member.id !== user.id &&
                            Boolean(
                              member.last_read_at &&
                                member.last_read_at >= message.created_at,
                            ),
                        ).length ?? 0)
                      : 0;
                  const unreadByCount =
                    message.sender_id === user.id && !activeConversation?.isSelf
                      ? Math.max(0, otherMembersCount - readCount)
                      : 0;

                  return (
                    <div key={message.id}>
                      {showDateDivider ? (
                        <div className="chat-date-divider">
                          <span>{formatKstDateDivider(message.created_at)}</span>
                        </div>
                      ) : null}
                      {showUnreadDivider ? (
                        <div className="chat-unread-divider">
                          <span>여기까지 읽으셨어요</span>
                        </div>
                      ) : null}
                      <MessageBubble
                        message={message}
                        isMine={message.sender_id === user.id}
                        groupedWithPrev={groupedWithPrev}
                        groupedWithNext={groupedWithNext}
                        onPreviewImage={openLightboxForSrc}
                        readCount={readCount}
                        unreadByCount={unreadByCount}
                        highlighted={highlightedMsgId === message.id}
                        searchQuery={inlineSearchOpen ? inlineSearchQuery : ""}
                        selectMode={selectMode}
                        selected={selectedMsgIds.includes(message.id)}
                        onToggleSelect={() => toggleSelectMessage(message.id)}
                        onJumpToMessage={jumpToMessage}
                        onRetry={() => void retryOptimisticMessage(message)}
                        onRemoveFailed={() => removeFailedMessage(message.id)}
                        onOpenContextMenu={(event) => {
                          event.preventDefault();
                          setContextMenu({ x: event.clientX, y: event.clientY, message });
                        }}
                        readMembers={
                          message.sender_id === user.id && activeConversation?.isGroup
                            ? activeConversation.members
                                .filter(
                                  (member) =>
                                    member.id !== user.id &&
                                    Boolean(
                                      member.last_read_at &&
                                        member.last_read_at >= message.created_at,
                                    ),
                                )
                                .map((m) => ({
                                  nickname: m.nickname,
                                  avatar_url: m.avatar_url,
                                }))
                            : undefined
                        }
                        onReply={() => {
                          setReplyTo(message);
                          setThreadRoot(
                            message.thread_root_id
                              ? messages.find((m) => m.id === message.thread_root_id) ?? message
                              : message,
                          );
                        }}
                        onEdit={() => void editMessage(message)}
                        onDelete={() => void deleteMessage(message)}
                        onReact={(emoji) => void reactToMessage(message, emoji)}
                        onBookmark={() => void toggleBookmark(message)}
                        onReport={() => void reportMessage(message)}
                        onPollVote={(key) => void votePoll(message, key)}
                        onPin={() => void pinMessage(message)}
                        onOpenThread={
                          view === "thread" && (replyCountById[message.id] ?? 0) > 0
                            ? () => {
                                const root = message.thread_root_id
                                  ? messages.find((m) => m.id === message.thread_root_id) ?? message
                                  : message;
                                setThreadRoot(root);
                                setReplyTo(root);
                                setView("thread-detail");
                              }
                            : undefined
                        }
                        onRecordView={() => void recordMessageView(message)}
                        onForward={() => setSheet({ type: "forward", message })}
                        onQuote={
                          message.message_kind === "exam_card"
                            ? () => setSheet({ type: "quote", message, comment: "" })
                            : undefined
                        }
                        onJoinLive={
                          message.message_kind === "live_session"
                            ? () => {
                                const lp = message.payload as unknown as LiveSessionPayload;
                                if (activeConversation && lp?.endsAt) {
                                  persistActiveTimer({
                                    conversationId: activeConversation.id,
                                    title: activeConversation.title,
                                    label: lp.title || "라이브 스터디",
                                    endsAt: lp.endsAt,
                                  });
                                }
                                notify(
                                  "라이브에 참가했어요. 창을 닫아도 미니 타이머로 이어집니다.",
                                  "success",
                                );
                              }
                            : undefined
                        }
                        onHashtag={(tag) => {
                          setGlobalSearchQuery(tag);
                          setView("global-search");
                        }}
                        onOpenMockMini={(payload) =>
                          setSheet({
                            type: "mock-mini",
                            subject: String(payload.subject),
                            year: String(payload.year),
                            href: payload.href,
                          })
                        }
                      />
                    </div>
                  );
                })
              ) : (
                <ChatEmptyState
                  title={
                    view === "thread-detail" ? "스레드에 메시지가 없어요" : "첫 메시지를 보내보세요"
                  }
                  body={
                    view === "thread-detail"
                      ? "아래에서 원문에 답글을 남겨 보세요."
                      : "기출 카드·타이머·OX 폴도 왼쪽 + 버튼에서 바로 보낼 수 있어요."
                  }
                  actionLabel={view === "thread-detail" ? undefined : "학습 도구 열기"}
                  onAction={view === "thread-detail" ? undefined : () => setPlusOpen(true)}
                />
              )}
              <div ref={messagesEndRef} />
            </div>

            {showScrollDown ? (
              <button
                type="button"
                onClick={scrollToBottom}
                className={`chat-scroll-down chat-focus ${incomingWhileScrolled > 0 ? "has-new" : ""}`}
              >
                <ChatGlyph name="arrowDown" className="h-3.5 w-3.5" />
                {incomingWhileScrolled > 0 ? `새 메시지 ${incomingWhileScrolled}` : "맨 아래로"}
              </button>
            ) : null}
          </div>

          {selectMode ? (
            <div className="chat-select-bar" role="toolbar" aria-label="선택된 메시지 작업">
              <span className="text-[12.5px] font-bold text-ink">
                {selectedMsgIds.length}개 선택
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={selectedMsgIds.length === 0}
                  onClick={() => void copySelectedMessages()}
                  className="chat-pill-btn chat-pill-btn--ghost chat-focus"
                >
                  <ChatGlyph name="copy" />
                  복사
                </button>
                <button
                  type="button"
                  disabled={selectedMsgIds.length === 0}
                  onClick={forwardSelectedMessages}
                  className="chat-pill-btn chat-pill-btn--soft chat-focus"
                >
                  <ChatGlyph name="forward" />
                  전달
                </button>
                <button
                  type="button"
                  disabled={selectedMsgIds.length === 0}
                  onClick={() => void bookmarkSelectedMessages()}
                  className="chat-pill-btn chat-pill-btn--ghost chat-focus"
                >
                  <ChatGlyph name="bookmark" />
                  북마크
                </button>
                <button
                  type="button"
                  disabled={selectedMsgIds.length === 0}
                  onClick={() => void deleteSelectedMessages()}
                  className="chat-pill-btn chat-pill-btn--ghost text-[var(--chat-danger)] chat-focus"
                >
                  삭제
                </button>
                <button
                  type="button"
                  onClick={exitSelectMode}
                  className="chat-pill-btn chat-pill-btn--primary chat-focus"
                >
                  완료
                </button>
              </div>
            </div>
          ) : (
            <form
              className="chat-glass-composer relative"
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage();
              }}
            >
              <TypingIndicatorPill typingUsers={typingUsers} />

              {uploadProgress ? (
                <div className="chat-upload-bar">
                  <span>
                    파일 업로드 중 {uploadProgress.current} / {uploadProgress.total}
                  </span>
                  <div className="chat-upload-bar__track">
                    <div
                      className="chat-upload-bar__fill"
                      style={{
                        width: `${Math.round(
                          (uploadProgress.current / Math.max(1, uploadProgress.total)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}

            {currentExamContext && shareMode === "none" && !channelPostBlocked ? (
              <button
                type="button"
                onClick={() => {
                  setShareMode("exam");
                  setShareExamId(currentExamContext.href);
                  setShareStem(currentExamContext.stem);
                  setShareMeta(
                    `${currentExamContext.subjectLabel}|${currentExamContext.year}|${currentExamContext.questionNo}`,
                  );
                  notify(
                    `${currentExamContext.subjectLabel} ${currentExamContext.year}년 ${currentExamContext.questionNo}번을 바로 담았어요.`,
                    "success",
                  );
                }}
                className="chat-context-chip chat-focus"
              >
                <ChatGlyph name="book" className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">
                  현재 보고 있는 문제 바로 공유 · {currentExamContext.subjectLabel}{" "}
                  {currentExamContext.year}년 {currentExamContext.questionNo}번
                </span>
                <span className="shrink-0 text-[11px] opacity-80">담기 →</span>
              </button>
            ) : null}

            {activeMentionMatch ? (
              <div className="chat-mention-popover p-1.5">
                <p className="px-2.5 py-1 text-[10.5px] font-semibold text-fog">멘션할 참여자</p>
                {activeMentionMatch.candidates.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      updateDraftForActiveRoom((prev) =>
                        prev.replace(/(^|\s)@[^\s@]*$/u, `$1@${member.nickname} `),
                      );
                      composerTextareaRef.current?.focus();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--chat-accent-soft)]"
                  >
                    <Avatar
                      nickname={member.nickname}
                      url={member.avatar_url}
                      size="sm"
                      online={onlineById.has(member.id)}
                    />
                    <span className="truncate text-[13px] font-semibold text-ink">
                      {member.nickname}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {shareMode !== "none" ? (
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                  style={{ background: "var(--chat-accent-grad)" }}
                >
                  {shareMode === "exam"
                    ? "기출 카드"
                    : shareMode === "wrong"
                      ? "오답 공유"
                      : shareMode === "timer"
                        ? "타이머"
                        : shareMode === "poll"
                          ? "OX 폴"
                          : shareMode === "note"
                            ? "노트 카드"
                            : shareMode === "live"
                              ? "라이브"
                              : "모의고사"}
                </span>
                <button
                  type="button"
                  onClick={() => setShareMode("none")}
                  className="text-[11.5px] font-medium text-fog hover:text-ink"
                >
                  취소
                </button>
              </div>
            ) : null}

            {shareMode === "exam" || shareMode === "wrong" || shareMode === "mock" ? (
              <>
                <ChatSharePicker
                  mode={shareMode}
                  onPick={(picked: PickedShare) => {
                    setShareExamId(picked.examId);
                    setShareStem(picked.stem);
                    setShareMeta(
                      [picked.subjectLabel || picked.subject, picked.year, picked.questionNo]
                        .filter((v) => v !== undefined && v !== "")
                        .join("|"),
                    );
                    if (picked.mode === "mock") {
                      setShareMeta(`${picked.subject}|${picked.year}`);
                    }
                    notify(
                      picked.mode === "mock"
                        ? `${picked.subjectLabel} ${picked.year}년 모의고사 선택`
                        : `${picked.subjectLabel} ${picked.year}년 ${picked.questionNo}번 선택`,
                      "success",
                    );
                  }}
                />
                {shareStem ? (
                  <div className="mb-2 rounded-2xl border border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)] px-3 py-2">
                    <p className="text-[11px] font-semibold text-[var(--chat-accent-strong)]">
                      선택됨 · {shareMeta || shareExamId}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[12px] text-ink">{shareStem}</p>
                  </div>
                ) : null}
              </>
            ) : null}

            {shareMode === "timer" ? (
              <div className="chat-card mb-2 flex items-center gap-2.5 p-2.5">
                <label className="chat-label">집중 시간(분)</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(Number(e.target.value) || 25)}
                  className="w-20 px-2.5 py-1.5 text-[12.5px]"
                />
              </div>
            ) : null}

            {shareMode === "note" ? (
              <div className="mb-2 space-y-1.5">
                <input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="노트 제목"
                  className="w-full px-3.5 py-2 text-[13px]"
                />
                <textarea
                  value={shareStem}
                  onChange={(e) => setShareStem(e.target.value)}
                  placeholder="긴 해설·정리 본문"
                  rows={4}
                  className="w-full px-3.5 py-2 text-[13px]"
                />
              </div>
            ) : null}

            {shareMode === "live" ? (
              <div className="chat-card mb-2 space-y-2 p-3">
                <input
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  placeholder="라이브 제목 (예: 민법 1시간 집중)"
                  className="w-full px-3 py-2 text-[12.5px]"
                />
                <div className="flex items-center gap-2">
                  <label className="chat-label">집중 시간(분)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(Number(e.target.value) || 25)}
                    className="w-20 px-2.5 py-1.5 text-[12.5px]"
                  />
                </div>
              </div>
            ) : null}

            {shareMode === "poll" ? (
              <div className="chat-card mb-2 space-y-2 p-3">
                <input
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="OX 폴 질문"
                  className="w-full px-3 py-2 text-[12.5px]"
                />
                <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-fog">
                  <span className="flex items-center gap-1.5">
                    <span className="font-semibold text-smoke">정답</span>
                    {(["O", "X"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPollCorrectKey(key)}
                        className={`chat-pill-btn ${
                          pollCorrectKey === key ? "chat-pill-btn--primary" : "chat-pill-btn--ghost"
                        }`}
                      >
                        {key}
                      </button>
                    ))}
                  </span>
                  <label className="flex items-center gap-1.5">
                    마감
                    <input
                      type="number"
                      min={1}
                      max={168}
                      value={pollDueHours}
                      onChange={(e) => setPollDueHours(Number(e.target.value) || 24)}
                      className="w-16 px-2 py-1 text-[12px]"
                    />
                    시간 후
                  </label>
                </div>
              </div>
            ) : null}

            {shareMode === "mock" && shareMeta.includes("|") ? (
              <button
                type="button"
                className="mb-2 w-full rounded-2xl border border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)] px-3.5 py-2 text-left text-[12px] font-semibold text-[var(--chat-accent-strong)]"
                onClick={() => {
                  const [subject, year] = shareMeta.split("|").map((s) => s.trim());
                  const href =
                    subject && year ? `/exam/${subject}/${year}/mock` : shareExamId || "/exam";
                  setSheet({
                    type: "mock-mini",
                    subject: subject || "civillaw",
                    year: year || String(new Date().getFullYear()),
                    href,
                  });
                }}
              >
                채팅에서 미니로 열기 →
              </button>
            ) : null}

            {replyTo ? (
              <div className="mb-2 flex items-center gap-2.5 rounded-2xl border-l-2 border-[var(--chat-accent)] bg-[var(--chat-accent-soft)] px-3 py-2 text-[12px]">
                <ChatGlyph name="reply" className="h-3.5 w-3.5 shrink-0 text-[var(--chat-accent)]" />
                <p className="min-w-0 flex-1 truncate text-ink">
                  <b className="font-semibold">{replyTo.author.nickname}</b> ·{" "}
                  <span className="text-smoke">{replyTo.content || "첨부 메시지"}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  aria-label="답장 취소"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-fog hover:bg-[var(--chat-surface)] hover:text-ink"
                >
                  <ChatGlyph name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            {parseGichulInlineQuery(draft) !== null ? (
              <div className="chat-card mb-2 max-h-40 overflow-y-auto border-[var(--chat-accent-ring)]">
                <p className="border-b border-[var(--chat-border)] px-3 py-1.5 text-[10.5px] font-semibold text-[var(--chat-accent-strong)]">
                  @기출 · 예: @기출 민법 2024
                </p>
                {gichulLoading ? (
                  <p className="px-3 py-2 text-[11.5px] text-fog">검색 중…</p>
                ) : gichulHits.length ? (
                  gichulHits.map((hit) => {
                    const subjectLabel =
                      EXAM_SUBJECTS.find((s) => s.value === hit.subject)?.label ?? hit.subject;
                    return (
                      <button
                        key={hit.examId}
                        type="button"
                        className="block w-full border-b border-[var(--chat-border)] px-3 py-2 text-left last:border-0 hover:bg-[var(--chat-accent-soft)]"
                        onClick={() => {
                          setShareMode("exam");
                          setShareExamId(hit.examId);
                          setShareStem(hit.stem);
                          setShareMeta(`${subjectLabel}|${hit.year}|${hit.questionNo}`);
                          updateDraftForActiveRoom((prev) =>
                            prev.replace(/^@기출(?:\s+.*)?$/u, "").trimStart(),
                          );
                          setGichulHits([]);
                          notify(
                            `${subjectLabel} ${hit.year}년 ${hit.questionNo}번 선택`,
                            "success",
                          );
                        }}
                      >
                        <b className="text-[11.5px] text-ink">
                          {subjectLabel} {hit.year} · {hit.questionNo}번
                        </b>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] text-smoke">{hit.stem}</p>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-2 text-[11.5px] text-fog">
                    과목과 연도를 입력하면 문항이 나와요.
                  </p>
                )}
              </div>
            ) : null}

            {channelPostBlocked ? (
              <div className="mb-2 rounded-2xl border border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)] px-3.5 py-2 text-[12px] font-semibold text-[var(--chat-accent-strong)]">
                채널은 운영자만 글을 올릴 수 있어요
              </div>
            ) : null}

            {selectedFiles.length ? (
              <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--chat-border-strong)] bg-[var(--chat-surface-soft)] px-1 text-center text-[9.5px] text-smoke"
                  >
                    {file.type.startsWith("image/") ? (
                      <LocalImagePreview
                        file={file}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="line-clamp-2 px-1">
                        {file.type.startsWith("video/")
                          ? "🎬"
                          : file.type.startsWith("audio/")
                            ? "🎙"
                            : "📄"}
                        <br />
                        {file.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((items) => items.filter((_, i) => i !== index))
                      }
                      aria-label="첨부 제거"
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-[11px] text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {emojiPickerOpen ? (
              <ChatEmojiPicker
                onInsertEmoji={(emoji) => {
                  updateDraftForActiveRoom((prev) => `${prev}${emoji}`);
                  composerTextareaRef.current?.focus();
                }}
                onSendSticker={(text) => {
                  void sendMessage({ overrideContent: text });
                }}
                onClose={() => setEmojiPickerOpen(false)}
              />
            ) : null}

            {sendMenuOpen ? (
              <div className="chat-send-menu" role="dialog" aria-label="전송 옵션">
                <button
                  type="button"
                  disabled={!draft.trim() && !selectedFiles.length && shareMode === "none"}
                  onClick={() => void sendMessage({ silent: true })}
                  className="chat-menu-item disabled:opacity-45"
                >
                  <ChatGlyph name="mute" className="h-4 w-4 text-[var(--chat-accent)]" />
                  <span>
                    <b className="block text-[12.5px] font-semibold">조용히 보내기</b>
                    <small className="text-[11px] text-fog">상대 알림음 없이 전송</small>
                  </span>
                </button>
                <div className="mt-1.5 border-t border-[var(--chat-border)] px-2 pt-2">
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-smoke">
                    <ChatGlyph name="clock" className="h-3.5 w-3.5 text-[var(--chat-accent)]" />
                    예약 전송
                  </p>
                  <input
                    type="datetime-local"
                    value={scheduledForInput}
                    onChange={(e) => setScheduledForInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={
                      !scheduledForInput ||
                      (!draft.trim() && !selectedFiles.length && shareMode === "none")
                    }
                    onClick={() => void sendMessage({ scheduledFor: scheduledForInput })}
                    className="chat-primary chat-focus mt-2 min-h-[34px] w-full text-[12px]"
                  >
                    예약 등록하기
                  </button>
                </div>
              </div>
            ) : null}

            <div className="chat-compose-capsule">
              <button
                type="button"
                onClick={() => (recording ? stopVoice() : setPlusOpen(true))}
                disabled={sending || preparingFiles || channelPostBlocked}
                className={`chat-compose-add chat-focus ${recording ? "is-recording" : ""}`}
                aria-label={recording ? "녹음 중지" : "보내기 메뉴"}
              >
                <ChatGlyph name={recording ? "stop" : "plus"} className="h-[18px] w-[18px]" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])];
                  void queueFiles(files);
                  event.target.value = "";
                }}
              />
              <textarea
                ref={composerTextareaRef}
                value={draft}
                onChange={(event) => updateDraftForActiveRoom(event.target.value)}
                onPaste={handleComposerPaste}
                rows={1}
                placeholder={
                  channelPostBlocked
                    ? "채널은 운영자만 글을 올릴 수 있어요"
                    : recording
                      ? "녹음 중… 왼쪽 버튼을 눌러 중지"
                      : "메시지 입력 · @멘션, @기출, 이미지 붙여넣기"
                }
                disabled={channelPostBlocked}
                aria-label="메시지 입력"
                className="chat-bare-input chat-compose-input max-h-32 min-h-[38px] min-w-0 flex-1 resize-none disabled:opacity-60"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
              />
              {!channelPostBlocked && !recording ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSendMenuOpen(false);
                      setEmojiPickerOpen((v) => !v);
                    }}
                    aria-label="이모지 및 학습 스티커"
                    title="이모지 · 학습 스티커"
                    className={`chat-compose-tool chat-focus ${emojiPickerOpen ? "is-on" : ""}`}
                  >
                    <ChatGlyph name="smile" className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiPickerOpen(false);
                      setSendMenuOpen((v) => !v);
                    }}
                    aria-label="예약·무음 전송 옵션"
                    title="예약 · 조용히 보내기"
                    className={`chat-compose-tool chat-focus ${sendMenuOpen ? "is-on" : ""}`}
                  >
                    <ChatGlyph name="clock" className="h-[17px] w-[17px]" />
                  </button>
                </>
              ) : null}
              <button
                type="submit"
                aria-label={preparingFiles ? "준비 중" : sending ? "전송 중" : "전송"}
                disabled={
                  sending ||
                  preparingFiles ||
                  channelPostBlocked ||
                  recording ||
                  (!draft.trim() && !selectedFiles.length && shareMode === "none")
                }
                className="chat-compose-send-btn chat-focus"
              >
                <ChatGlyph name="send" className="h-[18px] w-[18px]" />
              </button>
            </div>
          </form>
          )}
        </div>
      ) : null}
    </>
  );

  return (
    <>
      {!isFullscreen && !open && activeTimer ? (
        <MiniTimerPill
          timer={activeTimer}
          onOpen={() => {
            setOpen(true);
            const existing = conversations.find((c) => c.id === activeTimer.conversationId);
            if (existing) void openThread(existing);
          }}
          onDismiss={() => persistActiveTimer(null)}
        />
      ) : null}

      {!isFullscreen && !open && incomingToast ? (
        <div className="chat-incoming-toast" role="status">
          <button
            type="button"
            onClick={() => {
              const target = conversations.find((c) => c.id === incomingToast.conversationId);
              setIncomingToast(null);
              setOpen(true);
              if (target) void openThread(target);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-[12px] font-bold text-ink">{incomingToast.title}</p>
            <p className="truncate text-[11.5px] text-smoke">{incomingToast.body}</p>
          </button>
          <button
            type="button"
            onClick={() => setIncomingToast(null)}
            aria-label="알림 닫기"
            className="chat-focus flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-fog hover:bg-[var(--chat-surface-soft)] hover:text-ink"
          >
            <ChatGlyph name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {!isFullscreen ? (
        <BrandChatFab
          onClick={() => setOpen((value) => !value)}
          badge={
            unreadTotal > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1 font-display text-[10px] font-bold text-paper shadow-sm">
                {unreadTotal > 9 ? "9+" : unreadTotal}
              </span>
            ) : null
          }
        />
      ) : null}

      {open ? (
        <div
          ref={panelRef}
          className={`chat-panel flex flex-col overflow-hidden ${
            isFullscreen
              ? "is-fullscreen relative h-full w-full"
              : `chat-panel-enter fixed inset-0 z-[60] sm:inset-auto sm:bottom-24 sm:right-5 sm:h-[min(84dvh,780px)] sm:w-[min(94vw,720px)] sm:rounded-[28px] ${
                  splitMode ? "is-expanded" : ""
                }`
          }`}
          data-chat-view={view}
          role="region"
          aria-label="봄기출 채팅"
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onTouchStart={(event) => {
            if (isFullscreen) return;
            const touch = event.touches[0];
            swipeStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchEnd={(event) => {
            if (isFullscreen) return;
            const start = swipeStartRef.current;
            const touch = event.changedTouches[0];
            swipeStartRef.current = null;
            if (!start || !touch) return;
            const distanceX = touch.clientX - start.x;
            const distanceY = Math.abs(touch.clientY - start.y);
            if (distanceX > 80 && distanceY < 70) setOpen(false);
          }}
        >
          {view === "thread" && isDraggingFiles ? (
            <div className="pointer-events-none absolute inset-3 z-[80] flex items-center justify-center rounded-[22px] border-2 border-dashed border-[var(--chat-accent)] bg-[var(--chat-glass-strong)] p-6 text-center shadow-2xl backdrop-blur-md">
              <div>
                <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)]">
                  <ChatGlyph name="image" className="h-7 w-7" />
                </span>
                <p className="font-display text-base font-bold text-ink">여기에 놓아 첨부하기</p>
                <p className="mt-1 chat-meta">사진·동영상·문서, 한 번에 최대 6개</p>
              </div>
            </div>
          ) : null}

          {error ? (
            <ChatToast
              message={error}
              tone={toastTone}
              onClose={() => {
                setError(null);
                setToastTone("info");
              }}
            />
          ) : null}

          {splitMode ? (
            <div className="chat-split-body">
              <aside className="chat-split-left">
                {hubTopChrome}
                {activeHubTab === "friends" ? friendsBody : null}
                {activeHubTab === "list" ? inboxBody : null}
                {activeHubTab === "topics" ? topicsBody : null}
              </aside>
              <main className="chat-split-right">
                {!hubView ? (
                  <>
                    {detailHeader}
                    {detailBody}
                  </>
                ) : (
                  <>
                    <div className="chat-chrome-top">
                      <div className="chat-header">
                        <div className="chat-header__row">
                          <div className="chat-header__title">
                            <h2 className="truncate font-display">봄기출 라운지</h2>
                          </div>
                          <div className="chat-header__utilities">
                            {fullscreenLinkButton}
                            {expandToggleButton}
                            {!isFullscreen ? (
                              <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="chat-icon-button chat-close chat-focus"
                                aria-label="닫기"
                              >
                                <ChatGlyph name="close" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="chat-thread-canvas flex flex-1 flex-col items-center justify-center">
                      <ChatEmptyState
                        title="대화를 선택해 주세요"
                        body="왼쪽 목록에서 친구, 대화방, 또는 과목별 스터디방을 누르면 이곳에 바로 열립니다."
                        actionLabel={
                          conversations[0] ? `최근 대화 열기 (${conversations[0].title})` : "스터디방 보기"
                        }
                        onAction={() => {
                          if (conversations[0]) void openThread(conversations[0]);
                          else setHubTab("topics");
                        }}
                      />
                    </div>
                  </>
                )}
              </main>
              {infoPanelOpen &&
              activeConversation &&
              (view === "thread" || view === "thread-detail") ? (
                <ChatRightInfoPanel
                  conversation={activeConversation}
                  onlineIds={onlineIdsSet}
                  pinnedList={pinnedList}
                  onClose={() => setInfoPanelOpen(false)}
                  onOpenProfile={(id) => setProfileId(id)}
                  onJumpMessage={(id) => jumpToMessage(id)}
                  onToggleMute={() => void toggleMute(activeConversation)}
                  onToggleArchive={() => void toggleArchive(activeConversation)}
                  onOpenStudy={() => setView("study")}
                  onOpenManage={() => setView("manage")}
                />
              ) : null}
            </div>
          ) : (
            <>
              {hubView ? hubTopChrome : detailHeader}
              {view === "list" ? inboxBody : null}
              {view === "friends" ? friendsBody : null}
              {view === "topics" ? topicsBody : null}
              {!hubView || view === "communities" ? detailBody : null}
            </>
          )}
        </div>
      ) : null}

      {contextMenu ? (
        <div
          className="chat-context-menu"
          style={{
            left: Math.min(contextMenu.x, typeof window !== "undefined" ? window.innerWidth - 196 : contextMenu.x),
            top: Math.min(contextMenu.y, typeof window !== "undefined" ? window.innerHeight - 280 : contextMenu.y),
          }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(contextMenu.message.content || "")
                .then(() => notify("메시지를 복사했어요.", "success"));
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="copy" className="h-4 w-4 text-smoke" />
            복사
          </button>
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              const m = contextMenu.message;
              setReplyTo(m);
              setThreadRoot(
                m.thread_root_id ? messages.find((x) => x.id === m.thread_root_id) ?? m : m,
              );
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="reply" className="h-4 w-4 text-smoke" />
            답장
          </button>
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              setSheet({ type: "forward", message: contextMenu.message });
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="forward" className="h-4 w-4 text-smoke" />
            전달
          </button>
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              void toggleBookmark(contextMenu.message);
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="bookmark" className="h-4 w-4 text-smoke" />
            {contextMenu.message.bookmarked ? "북마크 해제" : "북마크"}
          </button>
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              void pinMessage(contextMenu.message);
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="pin" className="h-4 w-4 text-smoke" />
            고정 / 해제
          </button>
          <button
            type="button"
            className="chat-menu-item"
            onClick={() => {
              setSelectMode(true);
              setSelectedMsgIds([contextMenu.message.id]);
              setContextMenu(null);
            }}
          >
            <ChatGlyph name="checkSquare" className="h-4 w-4 text-smoke" />
            다중 선택
          </button>
          {contextMenu.message.sender_id === user.id ? (
            <>
              <button
                type="button"
                className="chat-menu-item"
                onClick={() => {
                  void editMessage(contextMenu.message);
                  setContextMenu(null);
                }}
              >
                <ChatGlyph name="note" className="h-4 w-4 text-smoke" />
                수정
              </button>
              <button
                type="button"
                className="chat-menu-item text-[var(--chat-danger)]"
                onClick={() => {
                  void deleteMessage(contextMenu.message);
                  setContextMenu(null);
                }}
              >
                <ChatGlyph name="close" className="h-4 w-4" />
                삭제
              </button>
            </>
          ) : (
            <button
              type="button"
              className="chat-menu-item text-[var(--chat-danger)]"
              onClick={() => {
                void reportMessage(contextMenu.message);
                setContextMenu(null);
              }}
            >
              <ChatGlyph name="mute" className="h-4 w-4" />
              신고
            </button>
          )}
        </div>
      ) : null}

      {lightbox && lightbox.items[lightbox.index] ? (
        <div
          className="chat-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="이미지 확대 보기"
          onClick={() => setLightbox(null)}
        >
          {lightbox.items.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="이전 이미지"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((cur) =>
                    cur
                      ? {
                          ...cur,
                          index: (cur.index - 1 + cur.items.length) % cur.items.length,
                        }
                      : null,
                  );
                }}
                className="chat-lightbox__nav is-prev chat-focus"
              >
                <ChatGlyph name="back" className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="다음 이미지"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((cur) =>
                    cur ? { ...cur, index: (cur.index + 1) % cur.items.length } : null,
                  );
                }}
                className="chat-lightbox__nav is-next chat-focus"
              >
                <ChatGlyph name="arrowRight" className="h-5 w-5" />
              </button>
            </>
          ) : null}
          <img
            src={lightbox.items[lightbox.index].src}
            alt={lightbox.items[lightbox.index].name || "첨부 이미지"}
            className="chat-lightbox__img"
            onClick={(event) => event.stopPropagation()}
          />
          <div className="chat-lightbox__bar" onClick={(event) => event.stopPropagation()}>
            {lightbox.items.length > 1 ? (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                {lightbox.index + 1} / {lightbox.items.length}
              </span>
            ) : null}
            <span className="max-w-[200px] truncate">
              {lightbox.items[lightbox.index].name || "이미지"}
            </span>
            <a
              href={lightbox.items[lightbox.index].src}
              target="_blank"
              rel="noreferrer"
              download={lightbox.items[lightbox.index].name}
              className="chat-focus inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold text-white hover:bg-white/25"
            >
              <ChatGlyph name="download" className="h-3.5 w-3.5" />
              원본
            </a>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="닫기"
              className="chat-focus flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <ChatGlyph name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <ComposerPlusSheet
        open={plusOpen}
        onClose={() => setPlusOpen(false)}
        onPick={(mode) => {
          if (mode === "attach") {
            fileInputRef.current?.click();
            return;
          }
          if (mode === "voice") {
            void startVoice();
            return;
          }
          if (mode === "mock-mini") {
            setShareMode("mock");
            const [subject, year] = shareMeta.split("|").map((s) => s.trim());
            if (subject && year) {
              setSheet({
                type: "mock-mini",
                subject,
                year,
                href: `/exam/${subject}/${year}/mock`,
              });
            }
            return;
          }
          setShareMode(mode);
        }}
      />
      {sheet?.type === "mock-mini" ? (
        <ChatSheet title="모의고사 미니" onClose={() => setSheet(null)}>
          <p className="mb-2.5 text-[12.5px] text-smoke">
            {sheet.subject} · {sheet.year}년 · 풀이가 끝나면 모의고사 페이지에서
            결과를 채팅으로 공유할 수 있어요.
          </p>
          <div className="mb-3 overflow-hidden rounded-2xl border border-[var(--chat-border-strong)] bg-white">
            <iframe
              title="모의고사 미니"
              src={sheet.href}
              className="h-[52vh] w-full bg-white"
            />
          </div>
          <a
            href={sheet.href}
            target="_blank"
            rel="noreferrer"
            className="chat-primary chat-focus w-full text-[13px]"
          >
            전체 화면에서 풀기
          </a>
        </ChatSheet>
      ) : null}
      {sheet?.type === "report" ? (
        <ChatSheet title="메시지 신고" onClose={() => setSheet(null)}>
          <label className="chat-label block">사유</label>
          <select
            value={sheet.reason}
            onChange={(e) => setSheet({ ...sheet, reason: e.target.value })}
            className="mt-1.5 w-full px-3.5 py-2.5 text-[13px]"
          >
            {[
              ["spam", "스팸"],
              ["abuse", "욕설·괴롭힘"],
              ["sexual", "음란"],
              ["illegal", "불법"],
              ["privacy", "개인정보"],
              ["other", "기타"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <label className="chat-label mt-3.5 block">상세 (선택)</label>
          <textarea
            value={sheet.details}
            onChange={(e) => setSheet({ ...sheet, details: e.target.value })}
            rows={3}
            className="mt-1.5 w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => void submitReport()}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            신고 접수
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "checkin" ? (
        <ChatSheet title="학습 인증" onClose={() => setSheet(null)}>
          <label className="chat-label block">한마디 (선택)</label>
          <input
            value={sheet.note}
            onChange={(e) => setSheet({ ...sheet, note: e.target.value })}
            placeholder="오늘 목표 달성!"
            className="mt-1.5 w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => void submitCheckin()}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            인증하기
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "edit" ? (
        <ChatSheet title="메시지 수정" onClose={() => setSheet(null)}>
          <textarea
            value={sheet.value}
            onChange={(e) => setSheet({ ...sheet, value: e.target.value })}
            rows={4}
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => void submitEdit()}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            저장
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "keywords" ? (
        <ChatSheet title="키워드 알림" onClose={() => setSheet(null)}>
          <p className="chat-meta mb-2">쉼표로 구분해서 입력하세요.</p>
          <input
            value={sheet.value}
            onChange={(e) => setSheet({ ...sheet, value: e.target.value })}
            placeholder="민법, 등기, 취득세"
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => {
              void savePrefs({
                keyword_alerts: sheet.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 20),
              });
              setSheet(null);
              notify("키워드를 저장했어요.", "success");
            }}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            저장
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "rename" ? (
        <ChatSheet title="그룹 이름 변경" onClose={() => setSheet(null)}>
          <input
            value={sheet.value}
            onChange={(e) => setSheet({ ...sheet, value: e.target.value })}
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => {
              if (sheet.value.trim())
                void manageGroup("rename", undefined, sheet.value.trim());
              setSheet(null);
            }}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            변경
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "forward" ? (
        <ChatSheet title="메시지 전달" onClose={() => setSheet(null)}>
          <p className="chat-meta mb-2.5">전달할 대화를 고르세요.</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {conversations
              .filter((c) => c.id !== activeConversation?.id)
              .slice(0, 40)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void forwardMessage(sheet.message, c.id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-[var(--chat-accent-soft)]"
                >
                  <Avatar nickname={c.title} url={c.avatar_url} size="sm" />
                  <span className="truncate text-[13.5px] font-semibold text-ink">{c.title}</span>
                </button>
              ))}
          </div>
        </ChatSheet>
      ) : null}
      {sheet?.type === "bulk-forward" ? (
        <ChatSheet title={`메시지 ${sheet.messages.length}개 전달`} onClose={() => setSheet(null)}>
          <p className="chat-meta mb-2.5">전달할 대화를 고르세요.</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {conversations
              .filter((c) => c.id !== activeConversation?.id)
              .slice(0, 40)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void executeBulkForward(sheet.messages, c.id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-[var(--chat-accent-soft)]"
                >
                  <Avatar nickname={c.title} url={c.avatar_url} size="sm" />
                  <span className="truncate text-[13.5px] font-semibold text-ink">{c.title}</span>
                </button>
              ))}
          </div>
        </ChatSheet>
      ) : null}
      {sheet?.type === "quote" ? (
        <ChatSheet title="기출 인용" onClose={() => setSheet(null)}>
          <p className="mb-2.5 line-clamp-3 rounded-2xl bg-[var(--chat-surface-soft)] p-3 text-[12px] text-smoke">
            {(sheet.message.payload as ExamCardPayload | undefined)?.stem ||
              sheet.message.content}
          </p>
          <textarea
            value={sheet.comment}
            onChange={(e) => setSheet({ ...sheet, comment: e.target.value })}
            placeholder="코멘트를 남겨 보세요"
            rows={3}
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => void quoteExamMessage(sheet.message, sheet.comment)}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            인용 보내기
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "bookmark-folder" ? (
        <ChatSheet title="북마크 폴더" onClose={() => setSheet(null)}>
          <p className="chat-meta mb-2">저장할 폴더를 고르세요.</p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                void saveBookmarkToFolder(sheet.message, "");
                setSheet(null);
              }}
              className="flex w-full rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-ink hover:bg-[var(--chat-accent-soft)]"
            >
              미분류
            </button>
            {bookmarkFolders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => {
                  void saveBookmarkToFolder(sheet.message, folder.id);
                  setSheet(null);
                }}
                className="flex w-full rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-ink hover:bg-[var(--chat-accent-soft)]"
              >
                {folder.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              void loadBookmarkFolders();
              setSheet({ type: "new-folder", name: "" });
            }}
            className="chat-pill-btn chat-pill-btn--soft chat-focus mt-3"
          >
            + 새 폴더
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "new-folder" ? (
        <ChatSheet title="새 북마크 폴더" onClose={() => setSheet(null)}>
          <input
            value={sheet.name}
            onChange={(e) => setSheet({ ...sheet, name: e.target.value })}
            placeholder="폴더 이름"
            maxLength={40}
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => {
              void createBookmarkFolder(sheet.name);
              setSheet(null);
            }}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            만들기
          </button>
        </ChatSheet>
      ) : null}
      {sheet?.type === "slow" ? (
        <ChatSheet title="느린 채팅" onClose={() => setSheet(null)}>
          <p className="chat-meta mb-2">메시지 사이 최소 대기 시간(초). 0이면 해제.</p>
          <input
            type="number"
            min={0}
            max={600}
            value={sheet.value}
            onChange={(e) => setSheet({ ...sheet, value: e.target.value })}
            className="w-full px-3.5 py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => {
              void manageGroup("slow_mode", undefined, sheet.value || "0");
              setSheet(null);
            }}
            className="chat-primary chat-focus mt-4 w-full text-[13px]"
          >
            적용
          </button>
        </ChatSheet>
      ) : null}
      {profileId ? <ChatProfileModal profileId={profileId} myUserId={user.id} onClose={() => setProfileId(null)} /> : null}
    </>
  );
}
