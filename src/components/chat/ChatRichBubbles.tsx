"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type {
  ExamCardPayload,
  WrongSharePayload,
  TimerPayload,
  PollPayload,
  MockInvitePayload,
  MockResultPayload,
  CheckinPayload,
  ReminderPayload,
  ScheduleSharePayload,
  NoteCardPayload,
  LiveSessionPayload,
} from "@/lib/chat/features";
import { examHref } from "@/lib/chat/features";

function metaLine(parts: Array<string | number | undefined | null>) {
  return parts.filter(Boolean).join(" · ");
}

function ViewRibbon({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--chat-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--chat-accent-strong)]">
      {count}명 열람
    </span>
  );
}

function RepostRibbon({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--chat-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-smoke">
      ↻ {count}
    </span>
  );
}

function ExamCardInner({ payload }: { payload: ExamCardPayload }) {
  return (
    <>
      <p className="font-display text-[12.5px] font-bold text-ink">
        {metaLine([
          payload.subjectLabel || payload.subject,
          payload.year && `${payload.year}년`,
          payload.questionNo && `${payload.questionNo}번`,
        ]) || payload.examId}
      </p>
      <p className="mt-1 line-clamp-4 whitespace-pre-wrap font-display text-[13px] leading-relaxed text-smoke">
        {payload.stem}
      </p>
      {payload.label ? (
        <p className="mt-1.5 text-[11px] text-fog">{payload.label}</p>
      ) : null}
    </>
  );
}

export function ExamCardBubble({
  payload,
  mine,
  viewCount = 0,
  repostCount = 0,
  onRecordView,
}: {
  payload: ExamCardPayload;
  mine?: boolean;
  viewCount?: number;
  repostCount?: number;
  onRecordView?: () => void;
}) {
  const source = payload.quoted && payload.quotedExam ? payload.quotedExam : payload;
  const href = source.href || examHref(source.subject, source.year, source.questionNo);
  const seenRef = useRef(false);

  useEffect(() => {
    if (seenRef.current || !onRecordView) return;
    seenRef.current = true;
    onRecordView();
  }, [onRecordView]);

  const body = (
    <>
      <span className="chat-inline-tag">
        {payload.quoted ? "인용한 기출" : "기출 카드"}
      </span>
      {payload.quoted && payload.quoteComment ? (
        <p className="mt-2 whitespace-pre-wrap font-display text-[13px] leading-relaxed text-ink">
          {payload.quoteComment}
        </p>
      ) : null}
      {payload.quoted && payload.quotedExam ? (
        <div className="mt-2 rounded-xl border border-[var(--chat-border-strong)] bg-[var(--chat-canvas)] px-3 py-2">
          <p className="text-[10px] font-semibold text-fog">원문</p>
          <ExamCardInner payload={payload.quotedExam} />
        </div>
      ) : (
        <div className="mt-2">
          <ExamCardInner payload={payload} />
        </div>
      )}
      {href ? (
        <p className="mt-2.5 text-[11.5px] font-semibold text-[var(--chat-accent-strong)]">
          해설 보기 →
        </p>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        <ViewRibbon count={viewCount} />
        <RepostRibbon count={repostCount} />
      </div>
    </>
  );

  const className = `rounded-2xl border p-3 transition ${
    mine
      ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
      : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
  } ${href ? "hover:border-[var(--chat-accent)]" : ""}`;

  if (href) {
    return (
      <Link href={href} className={`block ${className}`} onClick={() => onRecordView?.()}>
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}

export function WrongShareBubble({
  payload,
  mine,
  viewCount = 0,
  repostCount = 0,
  onRecordView,
}: {
  payload: WrongSharePayload;
  mine?: boolean;
  viewCount?: number;
  repostCount?: number;
  onRecordView?: () => void;
}) {
  const href = payload.href || examHref(payload.subject, payload.year, payload.questionNo);
  const items = payload.items?.length ? payload.items : null;
  const seenRef = useRef(false);

  useEffect(() => {
    if (seenRef.current || !onRecordView) return;
    seenRef.current = true;
    onRecordView();
  }, [onRecordView]);

  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-rose-300/60 bg-rose-50/75 dark:border-rose-500/30 dark:bg-rose-950/35"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="inline-flex rounded-full bg-[var(--chat-danger-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--chat-danger)]">
        오답 같이 보기{items ? ` · ${items.length}문항` : ""}
      </span>
      {items ? (
        <ul className="mt-2 space-y-1.5">
          {items.slice(0, 8).map((item) => {
            const itemHref = item.href || examHref(item.subject, item.year, item.questionNo);
            const row = (
              <>
                <p className="font-display text-[12px] font-bold text-ink">
                  {metaLine([item.year && `${item.year}년`, item.questionNo && `${item.questionNo}번`])}
                </p>
                <p className="line-clamp-2 text-[12px] text-smoke">{item.stem}</p>
              </>
            );
            return (
              <li key={item.examId} className="rounded-xl border border-[var(--chat-border)] bg-[var(--chat-surface)] p-2.5">
                {itemHref ? (
                  <Link href={itemHref} className="block hover:opacity-85" onClick={() => onRecordView?.()}>
                    {row}
                  </Link>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <p className="mt-2 font-display text-[12.5px] font-bold text-ink">
            {metaLine([
              payload.subjectLabel || payload.subject,
              payload.year && `${payload.year}년`,
              payload.questionNo && `${payload.questionNo}번`,
            ]) || payload.examId}
          </p>
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[13px] text-smoke">
            {payload.stem}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            {payload.myPick ? (
              <span className="rounded-full bg-[var(--chat-danger-soft)] px-2.5 py-0.5 font-semibold text-[var(--chat-danger)]">
                내 답 {payload.myPick}
              </span>
            ) : null}
            {payload.correctLabel ? (
              <span className="rounded-full bg-[var(--chat-accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--chat-accent-strong)]">
                정답 {payload.correctLabel}
              </span>
            ) : null}
          </div>
          {href ? (
            <Link
              href={href}
              className="mt-2.5 inline-block text-[11.5px] font-semibold text-[var(--chat-accent-strong)]"
              onClick={() => onRecordView?.()}
            >
              해설 보기 →
            </Link>
          ) : null}
        </>
      )}
      <div className="flex flex-wrap gap-1.5">
        <ViewRibbon count={viewCount} />
        <RepostRibbon count={repostCount} />
      </div>
    </div>
  );
}

function useCountdownNow(endsAt?: string | null, stopped?: boolean) {
  const [tick, setTick] = useState(() => Date.now());
  const endsMs = endsAt ? new Date(endsAt).getTime() : 0;
  const active = Boolean(!stopped && endsMs > tick);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  return tick;
}

export function TimerBubble({
  payload,
  nowMs,
}: {
  payload: TimerPayload;
  nowMs?: number;
}) {
  const liveNow = useCountdownNow(payload.endsAt, payload.ended);
  const currentMs = nowMs ?? liveNow;
  const ends = new Date(payload.endsAt).getTime();
  const left = Math.max(0, Math.floor((ends - currentMs) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const done = payload.ended || left <= 0;
  return (
    <div className="rounded-2xl border border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)] px-3.5 py-3">
      <span className="chat-inline-tag">스터디 타이머</span>
      <p className="mt-1.5 font-display text-[22px] font-bold tabular-nums tracking-tight text-ink">
        {done ? "완료!" : `${mm}:${ss}`}
      </p>
      <p className="text-[12px] text-smoke">
        {payload.label || `${payload.minutes}분 집중`}
      </p>
    </div>
  );
}

export function PollBubble({
  payload,
  myVote,
  tallies,
  onVote,
  disabled,
  nowMs,
}: {
  payload: PollPayload;
  myVote?: string | null;
  tallies: Record<string, number>;
  onVote: (key: string) => void;
  disabled?: boolean;
  nowMs?: number;
}) {
  const liveNow = useCountdownNow(payload.dueAt, payload.closed);
  const currentMs = nowMs ?? liveNow;
  const total = Object.values(tallies).reduce((a, b) => a + b, 0) || 0;
  const dueMs = payload.dueAt ? new Date(payload.dueAt).getTime() : null;
  const closed = payload.closed || (dueMs != null && dueMs <= currentMs);
  const reveal =
    Boolean(payload.correctKey) &&
    (closed ||
      (payload.revealMode === "on_vote" && Boolean(myVote)) ||
      (payload.isQuiz && closed));
  const leftLabel =
    dueMs && !closed
      ? (() => {
          const s = Math.max(0, Math.floor((dueMs - currentMs) / 1000));
          const m = Math.floor(s / 60);
          return m >= 60
            ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음`
            : `${m}분 ${s % 60}초 남음`;
        })()
      : null;

  return (
    <div className="min-w-[220px] rounded-2xl border border-[var(--chat-border)] bg-[var(--chat-canvas)] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="chat-inline-tag">
          {payload.isQuiz || payload.correctKey ? "퀴즈 폴" : "OX 폴"}
        </span>
        {closed ? (
          <span className="rounded-full bg-[var(--chat-surface-muted)] px-2 py-0.5 text-[10px] font-bold text-smoke">
            마감
          </span>
        ) : leftLabel ? (
          <span className="text-[10.5px] text-fog">{leftLabel}</span>
        ) : null}
      </div>
      <p className="mt-2 font-display text-[13.5px] font-bold text-ink">
        {payload.question}
      </p>
      <div className="mt-2.5 space-y-1.5">
        {payload.options.map((opt) => {
          const count = tallies[opt.key] ?? 0;
          const pct = total ? Math.round((count / total) * 100) : 0;
          const selected = myVote === opt.key;
          const isCorrect = reveal && payload.correctKey === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              disabled={disabled || closed}
              onClick={() => onVote(opt.key)}
              className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-[13px] transition ${
                isCorrect
                  ? "border-[var(--chat-accent)] bg-[var(--chat-accent-soft)] font-semibold text-[var(--chat-accent-strong)]"
                  : selected
                    ? "border-[var(--chat-accent)] bg-[var(--chat-accent-soft)] font-semibold text-[var(--chat-accent-strong)]"
                    : "border-[var(--chat-border-strong)] bg-[var(--chat-surface)] text-ink hover:border-[var(--chat-accent-ring)]"
              } ${closed || disabled ? "opacity-90" : ""}`}
            >
              <span
                className="absolute inset-y-0 left-0 bg-[var(--chat-accent-soft)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
              <span className="relative flex justify-between gap-2">
                <span>
                  {opt.label}
                  {isCorrect ? (
                    <span
                      className="ml-1.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold text-white"
                      style={{ background: "var(--chat-accent-grad)" }}
                    >
                      정답
                    </span>
                  ) : null}
                </span>
                <span className="tabular-nums text-[11.5px] text-fog">
                  {count} · {pct}%
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {closed && total > 0 ? (
        <p className="mt-2 text-[11px] text-fog">총 {total}표</p>
      ) : null}
      {reveal && payload.correctKey ? (
        <p className="mt-1.5 text-[11.5px] font-semibold text-[var(--chat-accent-strong)]">
          정답 · {payload.correctKey}
        </p>
      ) : null}
    </div>
  );
}

export function MockInviteBubble({
  payload,
  mine,
  onOpenMini,
}: {
  payload: MockInvitePayload;
  mine?: boolean;
  onOpenMini?: () => void;
}) {
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="chat-inline-tag">모의고사 같이 풀기</span>
      <p className="mt-2 font-display text-[13.5px] font-bold text-ink">
        {payload.label || `${payload.subjectLabel || payload.subject} ${payload.year}년`}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {onOpenMini ? (
          <button
            type="button"
            onClick={onOpenMini}
            className="chat-pill-btn chat-pill-btn--primary"
          >
            채팅에서 열기
          </button>
        ) : null}
        <Link href={payload.href} className="chat-pill-btn chat-pill-btn--soft">
          전체 화면 →
        </Link>
      </div>
    </div>
  );
}

export function MockResultBubble({
  payload,
  mine,
}: {
  payload: MockResultPayload;
  mine?: boolean;
}) {
  const pct = payload.total > 0 ? Math.round((payload.correct / payload.total) * 100) : 0;
  const elapsed =
    payload.elapsedSec != null
      ? `${Math.floor(payload.elapsedSec / 60)}분 ${payload.elapsedSec % 60}초`
      : null;
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="chat-inline-tag">모의고사 결과</span>
      <p className="mt-2 font-display text-[13px] font-bold text-ink">
        {payload.subjectLabel || payload.subject} {payload.year}년
      </p>
      <p className="mt-1 text-[22px] font-bold tabular-nums text-[var(--chat-accent-strong)]">
        {payload.correct}/{payload.total}
        <span className="ml-1.5 text-[13px] font-semibold text-smoke">({pct}%)</span>
      </p>
      {elapsed ? <p className="mt-0.5 text-[11px] text-fog">소요 {elapsed}</p> : null}
      {payload.href ? (
        <Link
          href={payload.href}
          className="mt-2 inline-block text-[11.5px] font-semibold text-[var(--chat-accent-strong)]"
        >
          다시 풀기 →
        </Link>
      ) : null}
    </div>
  );
}

export function SpoilerChip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      className={`mx-0.5 inline rounded-md px-1.5 py-0.5 align-baseline text-[12px] font-medium transition ${
        open
          ? "bg-[var(--chat-accent-soft)] text-ink"
          : "select-none bg-slate-800 text-transparent dark:bg-slate-200"
      }`}
      title={open ? "가리기" : "탭해서 보기"}
      aria-label={open ? "스포일러 가리기" : "스포일러 보기"}
    >
      {open ? text : "████"}
    </button>
  );
}

export function CheckinBubble({
  payload,
  content,
  mine,
}: {
  payload: CheckinPayload;
  content: string;
  mine?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="inline-flex rounded-full bg-[var(--chat-online-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--chat-online-text)]">
        학습 인증
      </span>
      <p className="mt-2 font-display text-[13px] font-medium text-ink">{content}</p>
      {payload.streak ? (
        <p className="mt-1.5 text-[11.5px] font-bold text-[var(--chat-accent-strong)]">
          🔥 {payload.streak}일 연속 달성
        </p>
      ) : null}
    </div>
  );
}

export function SystemBubble({
  content,
  payload,
}: {
  content: string;
  payload?: Record<string, unknown> | null;
}) {
  const kind = payload?.kind;
  if (kind === "weekly" || kind === "dday" || kind === "goal" || payload?.reminderKey) {
    return (
      <ReminderBubble
        payload={{
          kind: (kind === "dday" || kind === "goal" ? kind : "weekly") as
            | "dday"
            | "weekly"
            | "goal",
          title: content.replace(/^📅\s*/, "").replace(/^⏰\s*/, ""),
          body: typeof payload?.body === "string" ? payload.body : undefined,
          dday: typeof payload?.dday === "string" ? payload.dday : null,
          reminderKey:
            typeof payload?.reminderKey === "string" ? payload.reminderKey : undefined,
        }}
      />
    );
  }
  return (
    <div className="mx-auto max-w-[90%] rounded-full border border-[var(--chat-border)] bg-[var(--chat-surface-soft)] px-3.5 py-1 text-center text-[11px] font-medium text-smoke">
      {content}
    </div>
  );
}

export function ReminderBubble({ payload }: { payload: ReminderPayload }) {
  const tone =
    payload.kind === "dday"
      ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
      : payload.kind === "goal"
        ? "border-amber-300/60 bg-amber-50/80 dark:border-amber-500/30 dark:bg-amber-950/35"
        : "border-[var(--chat-border)] bg-[var(--chat-surface)]";
  const eyebrow =
    payload.kind === "dday" ? "D-DAY 알림" : payload.kind === "goal" ? "목표 리마인더" : "주간 리마인더";
  return (
    <div className={`mx-auto w-full max-w-[92%] rounded-2xl border px-3.5 py-2.5 ${tone}`}>
      <span className="chat-inline-tag">{eyebrow}</span>
      <p className="mt-1.5 font-display text-[13px] font-bold text-ink">{payload.title}</p>
      {payload.body ? <p className="mt-1 text-[12px] text-smoke">{payload.body}</p> : null}
      {payload.dday ? (
        <p className="mt-1.5 text-[11px] font-semibold text-[var(--chat-accent-strong)]">
          시험일 {payload.dday}
        </p>
      ) : null}
    </div>
  );
}

export function ScheduleShareBubble({
  payload,
  mine,
}: {
  payload: ScheduleSharePayload;
  mine?: boolean;
}) {
  const due = new Date(payload.dueAt);
  const when = Number.isNaN(due.getTime())
    ? payload.dueAt
    : new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(due);
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="chat-inline-tag">스터디 일정</span>
      <p className="mt-2 font-display text-[13.5px] font-bold text-ink">{payload.title}</p>
      <p className="mt-1 text-[12px] text-smoke">{when}</p>
      {payload.place ? <p className="mt-0.5 text-[11px] text-fog">장소 · {payload.place}</p> : null}
      {payload.note ? <p className="mt-1 line-clamp-2 text-[12px] text-smoke">{payload.note}</p> : null}
    </div>
  );
}

export function NoteCardBubble({
  payload,
  mine,
}: {
  payload: NoteCardPayload;
  mine?: boolean;
}) {
  const [open, setOpen] = useState(!(payload.collapsedByDefault ?? true));
  const long = (payload.body || "").length > 160;
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <span className="chat-inline-tag">노트 카드</span>
      <p className="mt-2 font-display text-[13.5px] font-bold text-ink">{payload.title}</p>
      {payload.subjectLabel || payload.subject ? (
        <p className="mt-0.5 text-[11px] text-fog">{payload.subjectLabel || payload.subject}</p>
      ) : null}
      <p
        className={`mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-smoke ${
          open ? "" : "line-clamp-4"
        }`}
      >
        {payload.body}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2 text-[11.5px] font-semibold text-[var(--chat-accent-strong)]"
        >
          {open ? "접기" : "더 보기"}
        </button>
      ) : null}
      {payload.sourceHref ? (
        <Link
          href={payload.sourceHref}
          className="mt-2 block text-[11.5px] font-semibold text-[var(--chat-accent-strong)]"
        >
          원문 보기 →
        </Link>
      ) : null}
    </div>
  );
}

export function LiveSessionBubble({
  payload,
  nowMs,
  mine,
  onJoin,
}: {
  payload: LiveSessionPayload;
  nowMs?: number;
  mine?: boolean;
  onJoin?: () => void;
}) {
  const liveNow = useCountdownNow(payload.endsAt, payload.status === "ended");
  const currentMs = nowMs ?? liveNow;
  const ends = new Date(payload.endsAt).getTime();
  const left = Math.max(0, Math.floor((ends - currentMs) / 1000));
  const done = payload.status === "ended" || left <= 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div
      className={`rounded-2xl border p-3 ${
        mine
          ? "border-[var(--chat-accent-ring)] bg-[var(--chat-accent-soft)]"
          : "border-[var(--chat-border)] bg-[var(--chat-canvas)]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="chat-inline-tag">라이브 스터디</span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            done
              ? "bg-[var(--chat-surface-muted)] text-smoke"
              : "bg-[var(--chat-online-soft)] text-[var(--chat-online-text)]"
          }`}
        >
          {!done ? <i className="chat-live-dot" aria-hidden="true" /> : null}
          {done ? "종료" : "LIVE"}
        </span>
      </div>
      <p className="mt-2 font-display text-[13.5px] font-bold text-ink">{payload.title}</p>
      {payload.subjectLabel || payload.subject ? (
        <p className="mt-0.5 text-[11px] text-fog">{payload.subjectLabel || payload.subject}</p>
      ) : null}
      <p className="mt-1 font-display text-[20px] font-bold tabular-nums text-ink">
        {done ? "종료됨" : `${mm}:${ss}`}
      </p>
      {payload.hostNickname ? (
        <p className="text-[11px] text-fog">호스트 · {payload.hostNickname}</p>
      ) : null}
      {!done && onJoin ? (
        <button
          type="button"
          onClick={onJoin}
          className="chat-pill-btn chat-pill-btn--primary mt-2.5"
        >
          참가하기
        </button>
      ) : null}
    </div>
  );
}
