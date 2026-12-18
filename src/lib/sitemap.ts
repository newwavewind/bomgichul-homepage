import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { ARCHIVE_SUBJECTS, EXAM_SUBJECTS, SITE_URL } from "@/lib/constants";
import { getAllConceptParams } from "@/lib/concepts";
import { getAllExamParams, getExamYearParams } from "@/lib/exam-questions";
import { ENGLISH_SYNTAX_CARDS } from "@/lib/english-syntax";
import {
  PUBLIC_SERVICE_SUBJECT_IDS,
  getPublicServiceExamSessions,
  getPublicServiceSubject,
} from "@/lib/public-service-content";
import {
  POLICE_SUBJECT_IDS,
  getPoliceExamSessions,
  getPoliceSubject,
} from "@/lib/police-content";
import {
  FIREFIGHTER_SUBJECT_IDS,
  getFirefighterExamSessions,
  getFirefighterSubject,
} from "@/lib/firefighter-content";
import {
  HOUSING_SUBJECT_IDS,
  getHousingExamSessions,
  getHousingSubject,
} from "@/lib/housing-content";
import {
  SOCIAL_WORKER_SUBJECT_IDS,
  getSocialWorkerExamSessions,
  getSocialWorkerSubject,
} from "@/lib/social-worker-content";
import {
  ENGLISH_SUBJECT_IDS,
  getEnglishExamSessions,
  getEnglishSubject,
} from "@/lib/english-content";
import {
  GUGEO_SUBJECT_IDS,
  getGugeoExamSessions,
  getGugeoSubject,
} from "@/lib/gugeo-content";
import {
  HAENGJEONGSA_SUBJECT_IDS,
  getHaengjeongsaExamSessions,
  getHaengjeongsaSubject,
} from "@/lib/haengjeongsa-content";
import {
  SEMUSA_SUBJECT_IDS,
  getSemusaSubject,
  getSemusaExamSessions,
} from "@/lib/semusa-content";
import {
  SANAN_SUBJECT_IDS,
  getSananSubject,
  getSananExamSessions,
} from "@/lib/sanan-content";
import {
  SONHAE_SUBJECT_IDS,
  getSonhaeSubject,
  getSonhaeExamSessions,
} from "@/lib/sonhae-content";
import {
  NOMUSA_SUBJECT_IDS,
  getNomusaSubject,
  getNomusaExamSessions,
} from "@/lib/nomusa-content";
import {
  GYEONGBI_SUBJECT_IDS,
  getGyeongbiSubject,
  getGyeongbiExamSessions,
} from "@/lib/gyeongbi-content";
import {
  GAMJEONG_SUBJECT_IDS,
  getGamjeongSubject,
  getGamjeongExamSessions,
} from "@/lib/gamjeong-content";
import {
  MULLYU_SUBJECT_IDS,
  getMullyuSubject,
  getMullyuExamSessions,
} from "@/lib/mullyu-content";
import {
  YOUTH_SUBJECT_IDS,
  getYouthSubject,
  getYouthExamSessions,
} from "@/lib/youth-content";
import {
  HISTORY_SUBJECT_IDS,
  getHistoryExamSessions,
  getHistorySubject,
} from "@/lib/history-content";
import {
  archiveBaseHref,
  communityBaseHref,
  isValidCommunityScope,
} from "@/lib/exam-track/community";
import { isRenderableExam } from "@/lib/exam-track/exam-render";
import { hasPublicListingContent } from "@/lib/exam-track/public-listing-content";
import type { ExamTrackExam } from "@/lib/exam-track/types";
import type { CommunityScope } from "@/types/database";
import { isPublicExamVisible } from "@/lib/public-exam-visibility";
import { isFreePatternVolume, patternBookCatalog, patternBookHref } from "@/lib/pattern-books/catalog";

type SitemapEntry = MetadataRoute.Sitemap[number];
type ExamRenderCheck = Pick<ExamTrackExam, "kind" | "stem" | "prompt" | "blanks">;

const ALL_SITEMAP_GROUPS = [
  "core",
  "pattern-books",
  "real-estate",
  "public-service",
  "police",
  "firefighter",
  "housing",
  "social-worker",
  "history",
  "english",
  "gugeo",
  "haengjeongsa",
  "semusa",
  "sanan",
  "sonhae",
  "nomusa",
  "gyeongbi",
  "gamjeong",
  "mullyu",
  "youth",
] as const;

export type SitemapGroup = (typeof ALL_SITEMAP_GROUPS)[number];

export const SITEMAP_GROUPS: readonly SitemapGroup[] = ALL_SITEMAP_GROUPS.filter(
  (group) => isPublicExamVisible(group),
);

const GROUP_SCOPE: Partial<Record<SitemapGroup, CommunityScope>> = {
  "real-estate": "real_estate",
  "public-service": "public_service",
  police: "police",
  firefighter: "firefighter",
  housing: "housing",
  "social-worker": "social_worker",
  history: "history",
  english: "english",
  gugeo: "gugeo",
  haengjeongsa: "haengjeongsa",
  semusa: "semusa",
  sanan: "sanan",
  sonhae: "sonhae",
  nomusa: "nomusa",
  gyeongbi: "gyeongbi",
  gamjeong: "gamjeong",
  mullyu: "mullyu",
  youth: "youth",
};

function page(
  path: string,
  changeFrequency: SitemapEntry["changeFrequency"],
  priority: number,
): SitemapEntry {
  return {
    // 한글 경로(한국사 「제75회」 등)를 페이지 canonical 과 같은 인코딩형으로 —
    // sitemaps.org 규격상 URL 은 RFC-3986 이스케이프여야 하고, 원문 그대로면
    // 사이트맵과 canonical 문자열이 갈린다(실측 8,816개가 이 상태였다).
    url: path === "/" ? SITE_URL : encodeURI(`${SITE_URL}${path}`),
    changeFrequency,
    priority,
  };
}

const CORE_PAGES: MetadataRoute.Sitemap = [
  page("/", "weekly", 1),
  page("/about", "yearly", 0.4),
  page("/pc-pro", "monthly", 0.7),
  page("/contact", "yearly", 0.3),
  page("/privacy", "yearly", 0.3),
  page("/terms", "yearly", 0.3),
  page("/ranks", "monthly", 0.7),
  page("/news", "daily", 0.5),
];

const REAL_ESTATE_PAGES: MetadataRoute.Sitemap = [
  page("/real-estate", "weekly", 0.9),
  page("/real-estate/intro", "monthly", 0.85),
  page("/community", "daily", 0.9),
  page("/archive", "daily", 0.9),
  page("/faq", "monthly", 0.8),
  // /subjects/* 과목 랜딩 6쪽은 사이트 어디에서도 링크하지 않는 고아라 뺐다.
  // 내부 링크(푸터·허브)를 걸고 나서 되살릴 것.
];

function getTrackPublicPages(basePath: string, includeConceptHub = false): MetadataRoute.Sitemap {
  return [
    page(basePath, "weekly", 0.9),
    page(`${basePath}/intro`, "monthly", 0.85),
    ...(includeConceptHub ? [page(`${basePath}/concepts`, "weekly", 0.8)] : []),
    page(`${basePath}/community`, "daily", 0.8),
    page(`${basePath}/archive`, "daily", 0.7),
    page(`${basePath}/faq`, "monthly", 0.6),
  ];
}

/** 공인중개사 기출문제 해설 — 정적 데이터 순회 */
function getRealEstateExamUrls(): MetadataRoute.Sitemap {
  const subjectUrls: MetadataRoute.Sitemap = EXAM_SUBJECTS.map((subject) => ({
    url: `${SITE_URL}/exam/${subject.value}`,
    changeFrequency: "monthly",
    priority: 0.7,
  }));
  const yearUrls: MetadataRoute.Sitemap = getExamYearParams().map(({ subject, year }) => ({
    url: `${SITE_URL}/exam/${subject}/${year}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  // 문항 단위 URL 은 사이트맵에서 뺀다. 12,990개 중 10,470개(80.6%)가 문항 페이지라
  // 크롤 예산이 실적을 내는 개념 상세·회차 목록에 배정되지 못했다(「발견됨—미색인」 7,801).
  // 페이지 자체와 내부 링크(회차 목록이 문항 전부에 앵커)는 그대로라 발견은 계속 된다.
  return [...subjectUrls, ...yearUrls];
}

function getRealEstateConceptUrls(): MetadataRoute.Sitemap {
  const subjectUrls: MetadataRoute.Sitemap = EXAM_SUBJECTS.map((subject) => ({
    url: `${SITE_URL}/concepts/${subject.value}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));
  const detailUrls: MetadataRoute.Sitemap = getAllConceptParams().map(({ subject, slug }) => ({
    url: `${SITE_URL}/concepts/${subject}/${slug}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  return [...subjectUrls, ...detailUrls];
}

function getNamespacedTrackUrls(
  basePath: string,
  subjectIds: string[],
  getSubject: (id: string) => {
    concepts: { slug: string }[];
    exams: (ExamRenderCheck & {
      year: number;
      sourceCode: string;
      questionNo: number;
    })[];
  } | null,
  getSessions: (id: string) => { year: number; sourceCode: string }[],
  {
    includeConcepts = true,
    includeQuestionUrls = false,
  }: { includeConcepts?: boolean; includeQuestionUrls?: boolean } = {},
): MetadataRoute.Sitemap {
  const urls: MetadataRoute.Sitemap = [];
  for (const subjectId of subjectIds) {
    const subject = getSubject(subjectId);
    if (!subject) continue;

    if (includeConcepts && subject.concepts.length > 0) {
      urls.push(page(`${basePath}/concepts/${subjectId}`, "weekly", 0.7));
      for (const concept of subject.concepts) {
        urls.push(page(`${basePath}/concepts/${subjectId}/${concept.slug}`, "monthly", 0.6));
      }
    }

    urls.push(page(`${basePath}/exam/${subjectId}`, "weekly", 0.7));
    for (const session of getSessions(subjectId)) {
      urls.push(
        page(
          `${basePath}/exam/${subjectId}/${session.year}/${session.sourceCode}`,
          "monthly",
          0.6,
        ),
      );
    }
    // New published question collections can opt in without changing the
    // existing sitemap policy for older tracks.
    if (includeQuestionUrls) {
      for (const exam of subject.exams.filter(isRenderableExam)) {
        urls.push(
          page(
            `${basePath}/exam/${subjectId}/${exam.year}/${exam.sourceCode}/${exam.questionNo}`,
            "monthly",
            0.6,
          ),
        );
      }
    }
  }
  return urls;
}

function getTrackLearningUrls(group: Exclude<SitemapGroup, "core" | "real-estate" | "pattern-books">) {
  switch (group) {
    case "public-service":
      return getNamespacedTrackUrls(
        "/public-service",
        PUBLIC_SERVICE_SUBJECT_IDS,
        getPublicServiceSubject,
        getPublicServiceExamSessions,
      );
    case "police":
      return getNamespacedTrackUrls(
        "/police",
        POLICE_SUBJECT_IDS,
        getPoliceSubject,
        getPoliceExamSessions,
      );
    case "firefighter":
      return getNamespacedTrackUrls(
        "/firefighter",
        FIREFIGHTER_SUBJECT_IDS,
        getFirefighterSubject,
        getFirefighterExamSessions,
      );
    case "housing":
      return getNamespacedTrackUrls(
        "/housing",
        HOUSING_SUBJECT_IDS,
        getHousingSubject,
        getHousingExamSessions,
      );
    case "social-worker":
      return getNamespacedTrackUrls(
        "/social-worker",
        SOCIAL_WORKER_SUBJECT_IDS,
        getSocialWorkerSubject,
        getSocialWorkerExamSessions,
      );
    case "history":
      // 한국사능력검정시험은 최근 공개·회차 17개(제65~81회)·850문항이라 문항 URL 까지 사이트맵에
      // 실어 발견·색인을 돕는다(감정평가사·물류관리사와 같은 선택). 문항 수가 크게 늘면
      // 회차까지만 남기고 문항은 회차 목록 링크로 발견하게 되돌린다.
      return getNamespacedTrackUrls(
        "/history",
        HISTORY_SUBJECT_IDS,
        getHistorySubject,
        getHistoryExamSessions,
        { includeConcepts: false, includeQuestionUrls: true },
      );
    case "english":
      return [
        ...getNamespacedTrackUrls(
          "/english",
          ENGLISH_SUBJECT_IDS,
          getEnglishSubject,
          getEnglishExamSessions,
          { includeConcepts: false },
        ),
        page("/english/concepts/gong9", "weekly", 0.7),
        ...ENGLISH_SYNTAX_CARDS.map((card) =>
          page(`/english/concepts/gong9/${card.id}`, "monthly", 0.6),
        ),
      ];
    case "gugeo":
      return getNamespacedTrackUrls(
        "/gugeo",
        GUGEO_SUBJECT_IDS,
        getGugeoSubject,
        getGugeoExamSessions,
        { includeConcepts: false },
      );
    case "haengjeongsa":
      return getNamespacedTrackUrls(
        "/haengjeongsa",
        HAENGJEONGSA_SUBJECT_IDS,
        getHaengjeongsaSubject,
        getHaengjeongsaExamSessions,
        { includeConcepts: false },
      );
    case "semusa":
      return getNamespacedTrackUrls(
        "/semusa",
        SEMUSA_SUBJECT_IDS,
        getSemusaSubject,
        getSemusaExamSessions,
        { includeConcepts: false },
      );
    case "sanan":
      return getNamespacedTrackUrls(
        "/sanan",
        SANAN_SUBJECT_IDS,
        getSananSubject,
        getSananExamSessions,
        { includeConcepts: false },
      );
    case "sonhae":
      return getNamespacedTrackUrls(
        "/sonhae",
        SONHAE_SUBJECT_IDS,
        getSonhaeSubject,
        getSonhaeExamSessions,
        { includeConcepts: false },
      );
    case "nomusa":
      return getNamespacedTrackUrls(
        "/nomusa",
        NOMUSA_SUBJECT_IDS,
        getNomusaSubject,
        getNomusaExamSessions,
        { includeConcepts: false },
      );
    case "gyeongbi":
      // 기출을 아직 싣지 않은 과목(문항 0)은 빈 쪽이라 사이트맵에 넣지 않는다 — 실으면 저절로 들어온다.
      return getNamespacedTrackUrls(
        "/gyeongbi",
        GYEONGBI_SUBJECT_IDS.filter((id) => (getGyeongbiSubject(id)?.exams.length ?? 0) > 0),
        getGyeongbiSubject,
        getGyeongbiExamSessions,
        { includeConcepts: false },
      );
    case "gamjeong":
      return getNamespacedTrackUrls(
        "/gamjeong",
        GAMJEONG_SUBJECT_IDS,
        getGamjeongSubject,
        getGamjeongExamSessions,
        { includeConcepts: false, includeQuestionUrls: true },
      );
    case "mullyu":
      return getNamespacedTrackUrls(
        "/mullyu",
        MULLYU_SUBJECT_IDS,
        getMullyuSubject,
        getMullyuExamSessions,
        { includeConcepts: false, includeQuestionUrls: true },
      );
    case "youth":
      // 문항 단위 URL 은 싣지 않는다 — 과목·회차까지만(앞 트랙들의 기본 정책). 22과목 × 9회차라
      // 문항까지 넣으면 4,950개가 사이트맵의 대부분을 차지한다. 문항은 회차 목록의 내부 링크로 발견된다.
      return getNamespacedTrackUrls(
        "/youth",
        YOUTH_SUBJECT_IDS,
        getYouthSubject,
        getYouthExamSessions,
        { includeConcepts: false },
      );
  }
}

export function publicContentPath(post: {
  id: string;
  category: string;
  community_scope: string | null;
}): string {
  const scope = isValidCommunityScope(post.community_scope)
    ? (post.community_scope as CommunityScope)
    : "real_estate";
  const base = post.category === "resource" ? archiveBaseHref(scope) : communityBaseHref(scope);
  return `${base}/${post.id}`;
}

async function getPublicContentUrls(scope: CommunityScope): Promise<MetadataRoute.Sitemap> {
  if (!isSupabaseConfigured()) return [];

  const { url, key } = getSupabaseEnv();
  const supabase = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  let query = supabase
    .from("posts")
    .select("id, category, community_scope, updated_at")
    .not("category", "in", "(bug,feedback,resource)")
    .order("updated_at", { ascending: false })
    .limit(5000);

  query =
    scope === "real_estate"
      ? query.or("community_scope.eq.real_estate,community_scope.is.null")
      : query.eq("community_scope", scope);

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((post) => ({
    url: `${SITE_URL}${publicContentPath(post)}`,
    lastModified: new Date(post.updated_at),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));
}

function uniqueEntries(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}

export function buildStaticSitemapGroup(group: SitemapGroup): MetadataRoute.Sitemap {
  if (!isPublicExamVisible(group)) return [];
  if (group === "core") return CORE_PAGES;

  if (group === "pattern-books") {
    const entries = [{ url: `${SITE_URL}${patternBookHref()}` }];
    for (const book of patternBookCatalog) {
      if (!isPublicExamVisible(book.site)) continue;
      if (patternBookCatalog.filter(entry => entry.site === book.site).length > 1) {
        entries.push({ url: `${SITE_URL}${patternBookHref(book.site)}` });
      }
      entries.push({ url: `${SITE_URL}${patternBookHref(book.site, book.id)}` });
      for (const [index, ids] of book.sectionIdsByVolume.entries()) {
        if (!isFreePatternVolume(index)) continue;
        for (const id of ids) {
          entries.push({ url: `${SITE_URL}${patternBookHref(book.site, book.id, id)}` });
        }
      }
    }
    return uniqueEntries(entries);
  }

  if (group === "real-estate") {
    return uniqueEntries([
      ...REAL_ESTATE_PAGES,
      ...getRealEstateConceptUrls(),
      ...getRealEstateExamUrls(),
    ]);
  }

  const publicPages = getTrackPublicPages(`/${group}`, group === "history");
  const lecturePages = group === 'firefighter'
    ? ['sobang', 'sobangbeop', 'haengjeongbeop'].map(subject => page(`/firefighter/lectures/${subject}`, 'weekly', 0.8))
    : group === 'police'
      ? ['constitution', 'criminal-law', 'police-science'].map(subject => page(`/police/lectures/${subject}`, 'weekly', 0.8))
      : [];
  return uniqueEntries([...publicPages, ...lecturePages, ...getTrackLearningUrls(group)]);
}

export async function buildSitemapGroup(group: SitemapGroup): Promise<MetadataRoute.Sitemap> {
  if (!isPublicExamVisible(group)) return [];
  const staticEntries = buildStaticSitemapGroup(group);
  const scope = GROUP_SCOPE[group];
  const publicContent = scope ? await getPublicContentUrls(scope) : [];
  // Every exam uses the same rule: exclude confirmed empty public listings,
  // restore them when content arrives, and preserve them on lookup failures.
  if (!scope) {
    return uniqueEntries([...staticEntries, ...publicContent]);
  }

  const [hasCommunity, hasArchive] = await Promise.all([
    hasPublicListingContent(scope, "community"),
    hasPublicListingContent(scope, "archive"),
  ]);
  const emptyListingUrls = new Set([
    ...(hasCommunity === false ? [`${SITE_URL}${communityBaseHref(scope)}`] : []),
    ...(hasArchive === false ? [`${SITE_URL}${archiveBaseHref(scope)}`] : []),
  ]);
  return uniqueEntries([
    ...staticEntries.filter((entry) => !emptyListingUrls.has(entry.url)),
    ...publicContent,
  ]);
}

export function sitemapChildUrl(group: SitemapGroup): string {
  return `${SITE_URL}/sitemaps/${group}.xml`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatLastModified(value: SitemapEntry["lastModified"]): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function renderSitemap(entries: MetadataRoute.Sitemap): string {
  const body = entries
    .map((entry) => {
      const lastModified = formatLastModified(entry.lastModified);
      return [
        "  <url>",
        `    <loc>${escapeXml(entry.url)}</loc>`,
        ...(lastModified ? [`    <lastmod>${lastModified}</lastmod>`] : []),
        ...(entry.changeFrequency
          ? [`    <changefreq>${entry.changeFrequency}</changefreq>`]
          : []),
        ...(entry.priority != null ? [`    <priority>${entry.priority}</priority>`] : []),
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function renderSitemapIndex(): string {
  const body = SITEMAP_GROUPS.map(
    (group) => `  <sitemap>\n    <loc>${escapeXml(sitemapChildUrl(group))}</loc>\n  </sitemap>`,
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export const SITEMAP_RESPONSE_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
} as const;
