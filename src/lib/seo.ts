import { stripMath } from "@/lib/math-text";
import type { Metadata } from "next";
import {
  PUBLISHER_CONTACT_EMAIL,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/constants";
import { isPublicExamVisible } from "@/lib/public-exam-visibility";

/** 검색 노출 제외 (로그인·관리자·연습 모드 등) */
export const ROBOTS_NOINDEX: Metadata["robots"] = {
  index: false,
  follow: false,
};

/** 검색 결과·필터 조합 페이지 — 링크는 따라가되 색인하지 않음 */
export const ROBOTS_NOINDEX_FOLLOW: Metadata["robots"] = {
  index: false,
  follow: true,
};

export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

type CanonicalParamValue = string | number | undefined | null;

/**
 * 목록 페이지 canonical URL 생성.
 * page=1, sort=latest, all 필터 값은 생략합니다.
 */
export function buildCanonicalUrl(
  path: string,
  params?: Record<string, CanonicalParamValue>
): string {
  const url = new URL(path, SITE_URL);

  if (params) {
    for (const [key, raw] of Object.entries(params)) {
      if (raw == null || raw === "") continue;
      const value = String(raw);
      if (value === "all" || value === "latest") continue;
      if (key === "page" && Number(value) <= 1) continue;
      url.searchParams.set(key, value);
    }
  }

  const qs = url.searchParams.toString();
  return qs ? `${url.pathname}?${qs}` : url.pathname;
}

export function truncateDescription(text: string, max = 160): string {
  const trimmed = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\*\*|__/g, "")
    .replace(/`+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

/**
 * 개념 제목이 「개념」·「의의」처럼 일반명사뿐이면 검색어가 되지 못한다.
 * 그럴 때만 단원명(sectionKo)을 앞에 붙여 무엇에 관한 개념인지 드러낸다.
 * 이미 긴 제목이나 단원명을 품은 제목은 그대로 둔다 — 덧붙이면 title 만 길어진다.
 */
export function conceptSeoTitle(titleKo: string, sectionKo?: string): string {
  const section = sectionKo?.trim();
  if (!section || titleKo.length > 10 || titleKo.includes(section)) return titleKo;
  return `${section} ${titleKo}`;
}

export function buildExamPageDescription({
  category,
  stem,
  correctChoice,
  explanationSummary,
  items,
}: {
  category?: string;
  stem: string;
  correctChoice?: number;
  explanationSummary?: string;
  items?: { key: string; label?: string; explanation?: string }[];
}): string {
  const correctKey = correctChoice == null ? null : String(correctChoice);
  const correctItem = correctKey ? items?.find((item) => item.key === correctKey) : undefined;
  const answerLabel = correctItem?.label || (correctChoice == null ? "" : `${correctChoice}번`);
  const explanation = stripMath(
    explanationSummary?.trim() ||
    correctItem?.explanation?.trim() ||
    items?.find((item) => item.explanation?.trim())?.explanation?.trim() ||
    "정답과 선지별 해설을 제공합니다.",
  );
  const answerText =
    answerLabel && !explanation.includes(`정답은 ${answerLabel}`)
      ? `정답은 ${answerLabel}입니다.`
      : "";

  return truncateDescription(
    [category ? `${category} ·` : "", stem, answerText, explanation]
      .filter(Boolean)
      .join(" "),
  );
}

export function buildPageMetadata({
  title,
  description,
  path,
  canonicalParams,
  robots,
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  canonicalParams?: Record<string, CanonicalParamValue>;
  robots?: Metadata["robots"];
  noIndex?: boolean;
}): Metadata {
  const canonical = buildCanonicalUrl(path, canonicalParams);
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const titleField: Metadata["title"] = title.includes(SITE_NAME)
    ? { absolute: title }
    : title;

  return {
    title: titleField,
    description,
    // types 를 함께 두는 까닭: 세그먼트의 alternates 는 레이아웃 것을 통째로 대체해서,
    // canonical 만 적으면 루트의 RSS 자동발견 링크가 전 페이지에서 사라졌다.
    alternates: {
      canonical,
      types: { "application/rss+xml": absoluteUrl("/rss.xml") },
    },
    // robots 키는 값이 있을 때만 둔다. robots: undefined 도 「정의」로 취급되어
    // 루트 레이아웃의 index,follow 메타를 지워 버렸다(트랙 페이지 전부에서 실측).
    ...(noIndex ? { robots: ROBOTS_NOINDEX_FOLLOW } : robots ? { robots } : {}),
    openGraph: {
      title: fullTitle,
      description,
      url: absoluteUrl(canonical),
      siteName: SITE_NAME,
      locale: "ko_KR",
      type: "website",
      // 세그먼트 openGraph 는 레이아웃 것을 통째로 대체한다 — 이미지를 다시 넣지
      // 않으면 홈 말고는 공유 카드에 그림이 없다(표본 30쪽 전수에서 og:image 0건).
      images: [
        { url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: SITE_NAME },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [absoluteUrl("/twitter-image")],
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildConceptLearningResourceJsonLd({
  title,
  description,
  path,
  subjectLabel,
}: {
  title: string;
  description: string;
  path: string;
  subjectLabel: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: title,
    description: truncateDescription(description, 500),
    url: absoluteUrl(path),
    inLanguage: "ko-KR",
    learningResourceType: "Concept",
    educationalLevel: "Professional certification",
    about: {
      "@type": "Thing",
      name: `공인중개사 ${subjectLabel}`,
    },
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

export function buildConceptItemListJsonLd({
  subjectLabel,
  path,
  items,
}: {
  subjectLabel: string;
  path: string;
  items: { name: string; path: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${subjectLabel} 기출 all-in-one 개념`,
    url: absoluteUrl(path),
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
    })),
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: ["Bomgichul", "봄 기출", "bomgichul.com"],
    url: SITE_URL,
    logo: absoluteUrl("/brand/bomgichul-search-icon.png"),
    description: SITE_DESCRIPTION,
    email: PUBLISHER_CONTACT_EMAIL,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: PUBLISHER_CONTACT_EMAIL,
        availableLanguage: ["ko"],
        url: absoluteUrl("/contact"),
      },
    ],
    // 브랜드→도메인 엔티티 대조용 자사 소유 프로필.
    // 공개 스토어에 실제로 있는 앱만 넣는다(없는 URL은 sameAs 신호가 깨진다).
    sameAs: [
      // App Store — 공개 출시된 봄기출 앱
      "https://apps.apple.com/kr/app/id6784651251",
      "https://apps.apple.com/kr/app/id6790764010",
      "https://apps.apple.com/kr/app/id6798675892",
      "https://apps.apple.com/kr/app/id6814271261",
      "https://apps.apple.com/kr/app/id6799456199",
      "https://apps.apple.com/kr/app/id6801141200",
      "https://apps.apple.com/kr/app/id6803106780",
      "https://apps.apple.com/kr/app/id6814767249",
      "https://apps.apple.com/kr/app/id6814634212",
      "https://apps.apple.com/kr/app/id6815671838",
      "https://apps.apple.com/kr/app/id6817339316",
      "https://apps.apple.com/kr/app/id6817147016",
      "https://apps.apple.com/kr/app/id6816073525",
      // Google Play — 공개 페이지가 있는 앱만
      "https://play.google.com/store/apps/details?id=com.sanghyun.civillaw",
      "https://play.google.com/store/apps/details?id=com.sanghyun.publicofficial",
      "https://play.google.com/store/apps/details?id=com.sanghyun.police",
      "https://play.google.com/store/apps/details?id=com.sanghyun.housing",
      "https://play.google.com/store/apps/details?id=com.sanghyun.socialworker",
      "https://play.google.com/store/apps/details?id=com.sanghyun.english",
      "https://play.google.com/store/apps/details?id=com.sanghyun.history",
    ],
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: ["Bomgichul", "bomgichul.com"],
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    inLanguage: "ko-KR",
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
    },
    // 구글 사이트링크 검색창 — /search?q= 와 맞춰 둔다.
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildPlatformHomeJsonLd() {
  const exams = [
    {
      name: "9급 공무원 국가직·지방직 기출 학습",
      url: absoluteUrl("/public-service"),
    },
    {
      name: "공인중개사 1·2차 기출 학습",
      url: absoluteUrl("/real-estate"),
    },
    {
      name: "경찰공무원 순경 공채 기출 학습",
      url: absoluteUrl("/police"),
    },
    {
      name: "소방공무원 소방학개론·소방관계법규·행정법총론 기출 학습",
      url: absoluteUrl("/firefighter"),
    },
    {
      name: "주택관리사보 기출 학습",
      url: absoluteUrl("/housing"),
    },
    {
      name: "사회복지사 1급 국가시험 기출 학습",
      url: absoluteUrl("/social-worker"),
    },
    ...(isPublicExamVisible("history")
      ? [
          {
            name: "한국사능력검정시험 심화 기출 학습",
            url: absoluteUrl("/history"),
          },
        ]
      : []),
    {
      name: "9급 공무원 영어 기출 학습",
      url: absoluteUrl("/english"),
    },
    {
      name: "9급 공무원 국어 기출 학습",
      url: absoluteUrl("/gugeo"),
    },
    {
      name: "행정사 1차 기출 학습",
      url: absoluteUrl("/haengjeongsa"),
    },
    {
      name: "세무사 1차 기출 학습",
      url: absoluteUrl("/semusa"),
    },
    {
      name: "산업안전지도사 1차 기출 학습",
      url: absoluteUrl("/sanan"),
    },
    {
      name: "손해평가사 1차 기출 학습",
      url: absoluteUrl("/sonhae"),
    },
    {
      name: "공인노무사 1차 기출 학습",
      url: absoluteUrl("/nomusa"),
    },
    {
      name: "경비지도사 1·2차 기출 학습",
      url: absoluteUrl("/gyeongbi"),
    },
    {
      name: "감정평가사 1차 기출 학습",
      url: absoluteUrl("/gamjeong"),
    },
    {
      name: "물류관리사 기출 학습",
      url: absoluteUrl("/mullyu"),
    },
    {
      name: "청소년상담사 기출 학습",
      url: absoluteUrl("/youth"),
    },
  ] as const;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "봄기출 시험별 기출 학습",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    inLanguage: "ko-KR",
    isPartOf: {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
    },
    mainEntity: {
      "@type": "ItemList",
      name: "봄기출 시험별 학습",
      numberOfItems: exams.length,
      itemListElement: exams.map((exam, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: exam.name,
        url: exam.url,
      })),
    },
  };
}

export function buildPublicServiceLearningResourceJsonLd({
  name,
  description,
  path,
  learningResourceType,
  educationalLevel = "9급 공무원 시험",
  aboutName = "9급 공무원 국가직·지방직 시험",
}: {
  name: string;
  description: string;
  path: string;
  learningResourceType: "Course" | "Concept" | "Quiz";
  educationalLevel?: string;
  aboutName?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name,
    description: truncateDescription(description, 500),
    url: absoluteUrl(path),
    inLanguage: "ko-KR",
    learningResourceType,
    educationalLevel,
    about: {
      "@type": "Thing",
      name: aboutName,
    },
    isAccessibleForFree: true,
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

/** 기출 문항 Quiz 구조화 데이터 — 검색에서 문제·정답 맥락 노출에 도움 */
export function buildExamQuizJsonLd({
  title,
  description,
  path,
  subjectLabel,
  year,
  questionNo,
  stem,
  choices,
  correctChoice,
  educationalLevel = "Professional certification",
  aboutName,
}: {
  title: string;
  description: string;
  path: string;
  subjectLabel: string;
  year: number;
  questionNo: number;
  stem: string;
  choices: { label: string; text: string; key: string }[];
  correctChoice: string;
  educationalLevel?: string;
  aboutName?: string;
}) {
  if (choices.length === 0) return null;

  const accepted = choices.find((c) => c.key === correctChoice);
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: title,
    description: truncateDescription(description, 300),
    url: absoluteUrl(path),
    inLanguage: "ko-KR",
    educationalLevel,
    about: {
      "@type": "Thing",
      name: aboutName || `공인중개사 ${subjectLabel}`,
    },
    hasPart: {
      "@type": "Question",
      name: `${year}년 ${subjectLabel} ${questionNo}번`,
      text: stem,
      educationalAlignment: {
        "@type": "AlignmentObject",
        alignmentType: "educationalSubject",
        targetName: subjectLabel,
      },
      ...(accepted
        ? {
            acceptedAnswer: {
              "@type": "Answer",
              text: `${accepted.label} ${accepted.text}`.trim(),
            },
          }
        : {}),
      suggestedAnswer: choices.map((c) => ({
        "@type": "Answer",
        text: `${c.label} ${c.text}`.trim(),
      })),
    },
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}
