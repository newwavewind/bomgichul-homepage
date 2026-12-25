const SOUND_MUTE_KEY = "bomgichul.chatSoundMuted";

export function isChatSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SOUND_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setChatSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SOUND_MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
}

let audioCtx: AudioContext | null = null;
let lastChimeAt = 0;

/** Zero-egress gentle two-tone notification chime using Web Audio API. */
export function playChatChime(): void {
  if (typeof window === "undefined" || isChatSoundMuted()) return;
  const nowMs = Date.now();
  if (nowMs - lastChimeAt < 900) return;
  lastChimeAt = nowMs;

  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") void audioCtx.resume();

    const t = audioCtx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, peak: number) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + startOffset);
      gain.gain.setValueAtTime(0.0001, t + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, t + startOffset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + startOffset + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t + startOffset);
      osc.stop(t + startOffset + duration + 0.02);
    };

    playTone(659.25, 0, 0.14, 0.06); // E5
    playTone(880, 0.07, 0.18, 0.055); // A5
  } catch {
    /* ignore autoplay restrictions */
  }
}
