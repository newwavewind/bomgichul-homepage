"use client";

import { useEffect, useMemo, useRef, useState } from "react";

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function deterministicBars(seed: string, count = 26): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= i * 31 + 17;
    h = Math.imul(h, 16777619);
    const normalized = ((h >>> 0) % 72) + 24;
    bars.push(normalized);
  }
  return bars;
}

const SPEEDS = [1, 1.5, 2] as const;

export function ChatVoicePlayer({
  src,
  durationHint,
  seed,
  mine = false,
}: {
  src: string;
  durationHint?: number | null;
  seed: string;
  mine?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint ?? 0);
  const [speedIdx, setSpeedIdx] = useState(0);

  const bars = useMemo(() => deterministicBars(seed, 26), [seed]);
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTime = () => setCurrentTime(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };
    const onPause = () => setPlaying(false);
    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("pause", onPause);
    return () => {
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("pause", onPause);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.playbackRate = SPEEDS[speedIdx];
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[nextIdx];
  };

  const seekToRatio = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    audio.currentTime = clamped * duration;
    setCurrentTime(audio.currentTime);
  };

  return (
    <div className={`chat-voice-player ${mine ? "is-mine" : ""}`}>
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "음성 일시정지" : "음성 재생"}
        className="chat-voice-player__play chat-focus"
      >
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            <rect x="2.5" y="2" width="3.2" height="10" rx="1" />
            <rect x="8.3" y="2" width="3.2" height="10" rx="1" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            <path d="M3.5 2.2 11.8 7 3.5 11.8V2.2Z" />
          </svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div
          className="chat-voice-player__bars"
          role="slider"
          aria-label="음성 재생 위치"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            seekToRatio((event.clientX - rect.left) / rect.width);
          }}
          onKeyDown={(event) => {
            if (!duration) return;
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              seekToRatio((currentTime - 5) / duration);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              seekToRatio((currentTime + 5) / duration);
            } else if (event.key === "Home") {
              event.preventDefault();
              seekToRatio(0);
            } else if (event.key === "End") {
              event.preventDefault();
              seekToRatio(1);
            }
          }}
        >
          {bars.map((heightPct, i) => {
            const active = i / bars.length <= progress;
            return (
              <span
                key={i}
                className={`chat-voice-player__bar ${active ? "is-active" : ""}`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] opacity-80 tabular-nums">
          <span>
            {playing || currentTime > 0 ? formatDuration(currentTime) : formatDuration(duration)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="chat-voice-player__speed chat-focus"
            aria-label="재생 배속 변경"
          >
            {SPEEDS[speedIdx]}x
          </button>
        </div>
      </div>
    </div>
  );
}
