import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { communityScopeLabel } from "@/lib/exam-track/community";
import type { CommunityScope } from "@/types/database";
import {
  PAST_EXAM_TITLE_PREFIX,
  type PastExamFileKind,
  type PastExamPdfGroup,
} from "@/lib/past-exam-search-shared";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";

export type { PastExamPdfGroup, PastExamPdfFile, PastExamFileKind } from "@/lib/past-exam-search-shared";
export { PAST_EXAM_SCOPE_OPTIONS, PAST_EXAM_TITLE_PREFIX } from "@/lib/past-exam-search-shared";

function publicArchiveUrl(filePath: string): string {
  const clean = filePath
    .replace(/^\/+/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `/api/archive-file/${clean}`;
}

function detectKind(title: string): PastExamFileKind {
  if (/정답|가답안|정답가안/.test(title)) return "answer";
  if (/문제지|시험지|시험문제|기출문제/.test(title) || /문제\s*$/.test(title)) {
    return "question";
  }
  return "other";
}

function kindLabel(kind: PastExamFileKind): string {
  switch (kind) {
    case "question":
      return "문제";
    case "answer":
      return "정답";
    default:
      return "파일";
  }
}

/** 문제/정답 짝을 맞추기 위한 공통 키 */
export function groupKeyFromTitle(title: string, scope: CommunityScope): string {
  const base = title
    .replace(PAST_EXAM_TITLE_PREFIX, "")
    .replace(/\s*·\s*(문제지|문제|최종정답|확정정답|정답|해설).*$/u, "")
    .replace(/\s+/g, " ")
    .trim();
  return `${scope}|${base}`;
}

export function displayLabelFromTitle(title: string): string {
  return title
    .replace(PAST_EXAM_TITLE_PREFIX, "")
    .replace(/\s*·\s*(문제지|문제|최종정답|확정정답|정답|해설).*$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractYear(title: string, scope: CommunityScope): number | null {
  const m = title.match(/(20\d{2})\s*년/);
  if (m) return Number(m[1]);
  const round = scope === "history" ? extractRound(title) : null;
  return round !== null && round >= 65 && round <= 80 ? 2023 + Math.floor((round - 65) / 4) : null;
}

function extractRound(title: string): number | null {
  const m = title.match(/(\d{2,3})\s*회/);
  return m ? Number(m[1]) : null;
}

export async function searchPastExamPdfs(options: {
  q?: string;
  scope?: "all" | CommunityScope;
  year?: number | null;
  round?: number | null;
  limit?: number;
}): Promise<PastExamPdfGroup[]> {
  if (!isSupabaseConfigured()) return [];

  const q = (options.q ?? "").trim();
  const scope = options.scope ?? "all";
  if (scope !== "all" && !isPublicCommunityScopeVisible(scope)) return [];
  const year = options.year && options.year >= 2000 && options.year <= 2100 ? options.year : null;
  const round =
    options.round && options.round >= 1 && options.round <= 200 ? options.round : null;
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 48);
  const supabase = createPublicClient();
  const narrowed = Boolean(year || round || q);

  let query = supabase
    .from("posts")
    .select(
      "id, title, community_scope, created_at, post_attachments(id, file_name, file_path, file_size, mime_type)",
    )
    .eq("category", "resource")
    .eq("resource_type", "past_exam")
    .like("title", `${PAST_EXAM_TITLE_PREFIX}%`)
    .order("created_at", { ascending: false })
    .limit(narrowed ? 500 : Math.min(limit * 4, 160));

  if (scope !== "all") {
    query = query.eq("community_scope", scope);
  } else if (!isPublicCommunityScopeVisible("history")) {
    query = query.neq("community_scope", "history");
  }

  // 한국사는 제목에 연도가 없고 `N회`만 있음
  if (round) {
    query = query.ilike("title", `%${round}회%`);
  } else if (year) {
    const firstHistoryRound = 65 + (year - 2023) * 4;
    if (scope === "all" && year >= 2023 && year <= 2026 && isPublicCommunityScopeVisible("history")) {
      const rounds = Array.from({ length: 4 }, (_, index) => `title.ilike.%${firstHistoryRound + index}회%`);
      query = query.or(`title.ilike.%${year}년%,and(community_scope.eq.history,or(${rounds.join(",")}))`);
    } else {
      query = query.ilike("title", `%${year}년%`);
    }
  }

  if (q) {
    const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6);
    for (const token of tokens) {
      query = query.ilike("title", `%${token}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error("past exam search failed:", error.message);
    return [];
  }

  const groups = new Map<string, PastExamPdfGroup>();

  for (const row of data ?? []) {
    const scopeValue = row.community_scope as CommunityScope;
    const key = groupKeyFromTitle(row.title, scopeValue);
    const attachments = Array.isArray(row.post_attachments) ? row.post_attachments : [];
    if (attachments.length === 0) continue;

    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: displayLabelFromTitle(row.title),
        scope: scopeValue,
        scopeLabel: communityScopeLabel(scopeValue),
        year: extractYear(row.title, scopeValue),
        round: scopeValue === "history" ? extractRound(row.title) : null,
        files: [],
      };
      groups.set(key, group);
    }

    const kind = detectKind(row.title);
    for (const file of attachments) {
      if (!file.file_path) continue;
      if (group.files.some((f) => f.fileName.normalize("NFC") === file.file_name.normalize("NFC"))) continue;
      group.files.push({
        kind,
        kindLabel: kindLabel(kind),
        postId: row.id,
        fileName: file.file_name,
        url: publicArchiveUrl(file.file_path),
      });
    }
  }

  const ordered = [...groups.values()].map((g) => ({
    ...g,
    files: [...g.files].sort((a, b) => {
      const order = { question: 0, answer: 1, other: 2 } as const;
      return order[a.kind] - order[b.kind];
    }),
  }));

  ordered.sort((a, b) => {
    if ((b.round ?? 0) !== (a.round ?? 0)) return (b.round ?? 0) - (a.round ?? 0);
    return (b.year ?? 0) - (a.year ?? 0);
  });

  return narrowed ? ordered : ordered.slice(0, limit);
}
