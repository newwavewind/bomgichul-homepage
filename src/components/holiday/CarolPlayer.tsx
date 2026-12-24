"use client";

import { useEffect, useRef, useState } from "react";

// H. R. Bramley & J. Stainer, Christmas Carols New and Old (Novello, 1867–78).
// Our own instrumental renders of nos. 6, 10, 45, 64 and 1. See public/holiday/credits.txt.
const tracks = [
  ["nowell", "저 들 밖에 한밤중에"],
  ["wenceslas", "착한 왕 웬체슬라스"],
  ["kings", "동방박사 세 사람"],
  ["ships", "세 척의 배"],
  ["tidings", "만백성 기뻐하여라"],
] as const;

const preference = "bom-carols-paused";

function rememberPause(paused: boolean) {
  try { localStorage.setItem(preference, paused ? "1" : "0"); } catch {}
}

export function CarolPlayer() {
  const player = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  function start(audio: HTMLAudioElement) {
    setFailed(false);
    void audio.play().catch((error: DOMException) => {
      // Browsers that require a tap should still show a working play button.
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") setFailed(true);
    });
  }

  useEffect(() => {
    const audio = player.current!;
    audio.volume = 0.25;
    let enabled = true;
    try { enabled = localStorage.getItem(preference) !== "1"; } catch {}
    if (enabled && !document.querySelector("video[autoplay]")) start(audio);
    function onMediaPlay(event: Event) {
      if (event.target instanceof HTMLMediaElement && event.target !== audio) audio.pause();
    }
    document.addEventListener("play", onMediaPlay, true);
    return () => {
      document.removeEventListener("play", onMediaPlay, true);
      audio.pause();
    };
  }, []);

  function toggle() {
    const audio = player.current!;
    if (audio.paused) {
      if (audio.error) audio.load();
      rememberPause(false);
      start(audio);
    } else {
      rememberPause(true);
      audio.pause();
    }
  }

  function next() {
    const audio = player.current!;
    const following = (index + 1) % tracks.length;
    setIndex(following);
    // Use the same media element so the user's playback permission survives a song change.
    audio.src = `/holiday/${tracks[following][0]}.m4a`;
    rememberPause(false);
    start(audio);
  }

  const label = playing ? "캐럴 일시정지" : "캐럴 재생";
  return (
    <div className="noel-player" role="group" aria-label="크리스마스 캐럴">
      <audio
        ref={player} src="/holiday/nowell.m4a" preload="none" onEnded={next}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => { setPlaying(false); setFailed(true); }}
      />
      <button type="button" onClick={toggle} aria-label={label} title={label}>
        <svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15" fill="currentColor">
          <path d={playing ? "M5 4H9V16H5ZM12 4H16V16H12Z" : "M5 3L17 10L5 17Z"} />
        </svg>
        <span>{failed ? "다시 재생" : playing ? tracks[index][1] : label}</span>
      </button>
      <button type="button" onClick={next} title="다음 캐럴" aria-label="다음 캐럴">
        <svg aria-hidden="true" viewBox="0 0 20 20" width="14" height="14" fill="currentColor">
          <path d="M3 4L13 10L3 16ZM14 4H17V16H14Z" />
        </svg>
      </button>
    </div>
  );
}
