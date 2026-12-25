const STORAGE_KEY = "bomgichul.brokenAvatarUrls";
const brokenMemoryCache = new Set<string>();
let hydrated = false;

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (typeof item === "string" && item) brokenMemoryCache.add(item);
      }
    }
  } catch {
    /* ignore storage errors */
  }
}

export function normalizeAvatarUrl(url?: string | null): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  return trimmed.replace(/^http:\/\/((?:k|img\d*)\.kakaocdn\.net)/i, "https://$1");
}

export function isBrokenAvatarUrl(url: string | null): boolean {
  if (!url) return true;
  hydrate();
  return brokenMemoryCache.has(url);
}

export function markBrokenAvatarUrl(url: string | null): void {
  if (!url) return;
  hydrate();
  if (brokenMemoryCache.has(url)) return;
  brokenMemoryCache.add(url);
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...brokenMemoryCache].slice(-120)),
    );
  } catch {
    /* ignore storage quota */
  }
}
