import { EXAM_SUBJECTS } from "@/lib/constants";

export type RichTextToken =
  | { type: "text"; value: string }
  | { type: "url"; value: string; href: string }
  | { type: "bold"; value: string }
  | { type: "code"; value: string }
  | { type: "mention"; value: string }
  | { type: "hashtag"; value: string }
  | { type: "spoiler"; value: string };

const RICH_TOKEN_RE =
  /(https?:\/\/[^\s<>"'`]+)|(\|\|[^|]+\|\|)|(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(@[0-9A-Za-z가-힣_]{2,20})|(#[0-9A-Za-z가-힣_]{1,24})/g;

function trimTrailingPunctuation(url: string): { clean: string; trailing: string } {
  const match = url.match(/([.,!?;:)\]]+)$/);
  if (!match) return { clean: url, trailing: "" };
  return {
    clean: url.slice(0, url.length - match[1].length),
    trailing: match[1],
  };
}

export function tokenizeRichChatText(text: string): RichTextToken[] {
  const out: RichTextToken[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(RICH_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      out.push({ type: "text", value: text.slice(lastIndex, idx) });
    }
    const [full, url, spoiler, code, bold, mention, hashtag] = match;
    if (url) {
      const { clean, trailing } = trimTrailingPunctuation(url);
      if (clean) out.push({ type: "url", value: clean, href: clean });
      if (trailing) out.push({ type: "text", value: trailing });
    } else if (spoiler) {
      out.push({ type: "spoiler", value: spoiler.slice(2, -2) });
    } else if (code) {
      out.push({ type: "code", value: code.slice(1, -1) });
    } else if (bold) {
      out.push({ type: "bold", value: bold.slice(2, -2) });
    } else if (mention) {
      out.push({ type: "mention", value: mention });
    } else if (hashtag) {
      out.push({ type: "hashtag", value: hashtag });
    } else {
      out.push({ type: "text", value: full });
    }
    lastIndex = idx + full.length;
  }
  if (lastIndex < text.length) {
    out.push({ type: "text", value: text.slice(lastIndex) });
  }
  return out;
}

export type ClientLinkPreview = {
  href: string;
  internal: boolean;
  badge: string;
  title: string;
  subtitle: string;
  host: string;
};

const KNOWN_DOMAINS: Array<[RegExp, string]> = [
  [/youtube\.com|youtu\.be/i, "YouTube"],
  [/law\.go\.kr/i, "국가법령정보센터"],
  [/naver\.com/i, "네이버"],
  [/kakao\.com|daum\.net/i, "카카오"],
  [/github\.com/i, "GitHub"],
  [/notion\.so|notion\.site/i, "Notion"],
  [/gosi\.kr|cyber\.gosi\.kr/i, "사이버국가고시센터"],
  [/q-net\.or\.kr/i, "큐넷"],
];

/** 100% client-side link preview parser — zero Cloudflare Worker or Supabase cost. */
export function extractClientLinkPreview(text: string): ClientLinkPreview | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s<>"'`]+/);
  if (!match) return null;
  const { clean } = trimTrailingPunctuation(match[0]);
  try {
    const parsed = new URL(clean);
    const host = parsed.hostname.replace(/^www\./, "");
    const isInternal =
      host === "bomgichul.com" ||
      host.endsWith(".bomgichul.com") ||
      host === "localhost" ||
      host === "127.0.0.1";

    if (isInternal) {
      const path = parsed.pathname;
      const examMatch = path.match(/^\/(?:([a-z0-9-]+)\/)?exam\/([^/]+)\/(\d{4})(?:\/(\d+))?/i);
      if (examMatch) {
        const [, track, subject, year, qNo] = examMatch;
        const label =
          EXAM_SUBJECTS.find((s) => s.value === subject || s.value === track)?.label ??
          decodeURIComponent(subject);
        return {
          href: `${path}${parsed.search}`,
          internal: true,
          badge: "봄기출 기출문제",
          title: qNo ? `${label} ${year}년 ${qNo}번` : `${label} ${year}년 기출`,
          subtitle: "눌러서 문제·해설 바로 보기",
          host: "bomgichul.com",
        };
      }
      if (path.includes("/daily")) {
        return {
          href: `${path}${parsed.search}`,
          internal: true,
          badge: "봄기출 매일 10문제",
          title: "매일 10문제 학습",
          subtitle: decodeURIComponent(path),
          host: "bomgichul.com",
        };
      }
      return {
        href: `${path}${parsed.search}`,
        internal: true,
        badge: "봄기출",
        title: decodeURIComponent(path === "/" ? "봄기출 홈" : path),
        subtitle: "봄기출 페이지 바로 열기",
        host: "bomgichul.com",
      };
    }

    const known = KNOWN_DOMAINS.find(([re]) => re.test(host))?.[1];
    const cleanPath = decodeURIComponent(parsed.pathname).replace(/\/$/, "");
    return {
      href: clean,
      internal: false,
      badge: known ?? host,
      title: cleanPath && cleanPath !== "/" ? cleanPath.slice(1, 72) : host,
      subtitle: host,
      host,
    };
  } catch {
    return null;
  }
}
