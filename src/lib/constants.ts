import type { PostCategory } from "@/types/database";

export const SITE_NAME = "봄기출";
export const SITE_URL = "https://www.bomgichul.com";
/** 핵심 슬로건 */
export const SITE_TAGLINE = "질문은 봄기출이 작성합니다.";
/** 커뮤니티 아이덴티티 */
export const SITE_IDENTITY = "수험생 커뮤니티";
/** 플랫폼 포지셔닝 */
export const SITE_PLATFORM = "기출 AI 학습 플랫폼";
/** 전체 브랜딩 문구 */
export const SITE_BRAND_LINE = `${SITE_NAME} | ${SITE_IDENTITY} | ${SITE_TAGLINE}`;
/** SEO / Open Graph / Twitter 기본 제목 */
export const SITE_TITLE =
  "봄기출 | 공무원·자격시험 기출문제와 해설";
export const SITE_DESCRIPTION =
  "공무원·공인중개사·경찰·소방·감정평가사·물류관리사·청소년상담사 등 국가시험의 기출문제와 해설을 무료로 학습하세요. 매일 10문제, 핵심 개념, 오답 복습과 수험생 커뮤니티를 봄기출에서 이용할 수 있습니다.";

/** 사업자·문의 — 푸터·소개·약관에 공통으로 쓴다 */
export const PUBLISHER_LEGAL_NAME = "봄기출";
export const PUBLISHER_BUSINESS_NUMBER = "381-03-03800";
export const PUBLISHER_CONTACT_EMAIL = "rotkdgus5@naver.com";
export const PUBLISHER_PRIVACY_EMAIL = PUBLISHER_CONTACT_EMAIL;

export const GA_MEASUREMENT_ID = "G-ET80RLKKXQ";

/** 앱 스토어 링크 — 공인중개사(기본) */
export const APP_LINKS = {
  /** Google Play — 봄기출 공인중개사 */
  android:
    "https://play.google.com/store/apps/details?id=com.sanghyun.civillaw",
  /** App Store — 봄기출 공인중개사 */
  ios: "https://apps.apple.com/kr/app/id6784651251",
} as const;

/** null 은 공개 스토어 페이지가 없음 — 그 버튼은 화면에 두지 않는다. */
export type AppStoreLinks = {
  android: string | null;
  ios: string | null;
};

/**
 * 시험별 스토어 링크.
 *
 * 2026-10-05 공개 스토어 실측(App Store iTunes lookup / Google Play 페이지 200).
 * 공개 페이지가 없는 스토어는 null — 버튼 자체를 그리지 않는다.
 * 비공개·클로즈드 테스트만 있는 패키지에 링크를 걸면 방문자가 404를 본다.
 */
export function appStoreLinksForScope(
  scope:
    | "real_estate"
    | "public_service"
    | "police"
    | "firefighter"
    | "housing"
    | "social_worker"
    | "history"
    | "english"
    | "gugeo"
    | "haengjeongsa"
    | "semusa"
    | "sanan"
    | "sonhae"
    | "nomusa"
    | "gyeongbi"
    | "gamjeong"
    | "mullyu"
    | "youth",
): AppStoreLinks {
  switch (scope) {
    case "public_service":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.publicofficial",
        ios: "https://apps.apple.com/kr/app/id6790764010",
      };
    case "police":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.police",
        ios: "https://apps.apple.com/kr/app/id6798675892",
      };
    case "firefighter":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.firefighter",
        ios: "https://apps.apple.com/kr/app/id6814271261",
      };
    case "housing":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.housing",
        ios: "https://apps.apple.com/kr/app/id6799456199",
      };
    case "social_worker":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.socialworker",
        ios: "https://apps.apple.com/kr/app/id6801141200",
      };
    case "history":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.history",
        ios: "https://apps.apple.com/kr/app/id6833074462",
      };
    case "english":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.english",
        ios: "https://apps.apple.com/kr/app/id6803106780",
      };
    case "gugeo":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.gugeo",
        ios: "https://apps.apple.com/kr/app/id6814767249",
      };
    case "haengjeongsa":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.haengjeongsa",
        ios: "https://apps.apple.com/kr/app/id6814634212",
      };
    case "semusa":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.semusa",
        ios: "https://apps.apple.com/kr/app/id6815671838",
      };
    case "sanan":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.sanan",
        ios: "https://apps.apple.com/kr/app/id6817339316",
      };
    case "sonhae":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.sonhae",
        ios: "https://apps.apple.com/kr/app/id6817147016",
      };
    case "nomusa":
      return {
        android:
          "https://play.google.com/store/apps/details?id=com.sanghyun.nomusa",
        ios: "https://apps.apple.com/kr/app/id6816073525",
      };
    case "gyeongbi":
      return {
        android: "https://play.google.com/store/apps/details?id=com.sanghyun.gyeongbi",
        ios: "https://apps.apple.com/kr/app/id6819304028",
      };
    case "gamjeong":
      return {
        android: "https://play.google.com/store/apps/details?id=com.sanghyun.gamjeong",
        ios: "https://apps.apple.com/kr/app/id6821985622",
      };
    case "mullyu":
      return {
        android: "https://play.google.com/store/apps/details?id=com.sanghyun.mullyu",
        ios: null,
      };
    case "youth":
      return {
        android: "https://play.google.com/store/apps/details?id=com.sanghyun.youthcounselor",
        ios: "https://apps.apple.com/kr/app/id6824690861",
      };
    default:
      return { android: APP_LINKS.android, ios: APP_LINKS.ios };
  }
}

const APP_SCOPE_BY_DAILY_EXAM = {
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
} as const;

/** 매일 10문제의 시험 경로를 해당 시험 전용 앱의 스토어 링크로 바꾼다. */
export function appStoreLinksForDailyExam(exam: string): AppStoreLinks {
  const scope =
    APP_SCOPE_BY_DAILY_EXAM[exam as keyof typeof APP_SCOPE_BY_DAILY_EXAM];
  return scope ? appStoreLinksForScope(scope) : { android: null, ios: null };
}

export const POSTS_PER_PAGE = 10;

export const CATEGORIES: {
  value: PostCategory | "all";
  label: string;
  description: string;
}[] = [
  { value: "all", label: "전체", description: "모든 게시글" },
  {
    value: "free",
    label: "자유게시판",
    description: "주제 제한 없이 자유롭게",
  },
  { value: "question", label: "질문", description: "공부 관련 질문" },
  { value: "resource", label: "자료공유", description: "기출, 노트, 팁 공유" },
  { value: "info", label: "수험정보", description: "시험 일정, 공고 등" },
  {
    value: "law_update",
    label: "법령정보",
    description: "시험 관련 법령·제도 개정 소식",
  },
  { value: "review", label: "합격후기", description: "합격 수기, 공부법 공유" },
  { value: "bug", label: "오류신고", description: "앱 문항·기능 오류 제보" },
  { value: "feedback", label: "피드백", description: "앱 개선 의견" },
];

/** 웹에서 직접 작성 가능한 카테고리 (앱 전용 제외) */
export const USER_WRITABLE_CATEGORIES = CATEGORIES.filter(
  (c) => c.value !== "all" && c.value !== "bug" && c.value !== "feedback",
);

/** 앱 전용 카테고리 (오류신고·피드백) — 게시판에서는 낮은 우선순위로 노출 */
export const APP_ONLY_CATEGORIES = CATEGORIES.filter(
  (c) => c.value === "bug" || c.value === "feedback",
);

/** 카테고리별 배지 색상 (Tailwind 클래스, 정적 문자열이어야 JIT가 인식함) */
export const CATEGORY_BADGE_CLASS: Record<PostCategory, string> = {
  question: "bg-iris/10 text-iris",
  resource: "bg-leaf/10 text-leaf",
  chat: "bg-magenta/10 text-magenta",
  free: "bg-burnt/10 text-burnt",
  info: "bg-electric-blue/10 text-electric-blue",
  law_update: "bg-coral/10 text-coral",
  review: "bg-amber/10 text-amber",
  bug: "bg-mist text-fog",
  feedback: "bg-mist text-fog",
};

/** 베스트 글 최소 조회수 (이상이면 베스트 탭에 노출) */
export const BEST_POST_MIN_VIEWS = 2;

/** 베스트 글에 포함되는 카테고리 (앱 전용 제외) */
export const BEST_BOARD_CATEGORIES: PostCategory[] = [
  "question",
  "resource",
  "free",
  "info",
  "law_update",
  "review",
  "chat",
];

/** 카테고리별 강조 이모지 (있는 것만) */
export const CATEGORY_EMOJI: Partial<Record<PostCategory, string>> = {
  review: "🏆",
  law_update: "⚖️",
};

export const CATEGORY_MAP = {
  ...Object.fromEntries(
    CATEGORIES.filter((c) => c.value !== "all").map((c) => [c.value, c.label]),
  ),
  chat: "자유게시판",
} as Record<PostCategory, string>;

/** 봄기출 앱 실제 기능 (ox-quiz-app 기준) */
export const APP_FEATURES = [
  {
    title: "AI 질문 작성",
    description:
      "막힌 문항의 지문·보기·해설을 분석해 ChatGPT·Gemini·Claude에 바로 물을 질문을 자동으로 만듭니다. 질문은 봄기출이 작성합니다.",
    icon: "✨",
    tag: "AI",
  },
  {
    title: "기출 O/X 학습",
    description:
      "연도별·목차별로 기출 O/X를 풀며 진도를 관리하세요. 실제 시험지 문장으로 빠르게 반복 학습합니다.",
    icon: "📚",
    tag: "학습",
  },
  {
    title: "시험 모드",
    description:
      "기출문제 일괄 채점, 출제 빈도 반영 랜덤 5~40문항으로 실전처럼 연습할 수 있어요.",
    icon: "📝",
    tag: "시험",
  },
  {
    title: "개념카드",
    description:
      "10년치 기출 해설에서 뽑은 주제별 O/X 카드. 시험이 반복해서 묻는 쟁점만 압축해 암기하세요.",
    icon: "🃏",
    tag: "개념카드",
  },
  {
    title: "빈칸 채우기",
    description:
      "핵심 용어와 문장을 빈칸으로 채우며 암기합니다. 연도별·목차별로 선택해 학습할 수 있어요.",
    icon: "✏️",
    tag: "학습",
  },
  {
    title: "출제 통계",
    description:
      "PART·장·소분류별 출제 빈도, 연도별 히트맵, TOP 10 토픽. 약한 단원을 탭하면 바로 학습으로 이동합니다.",
    icon: "📊",
    tag: "통계",
  },
  {
    title: "암기노트 · 용어집",
    description:
      "학습 중 메모한 암기노트와 과목별 용어집을 한곳에서 확인하세요. 헷갈리는 용어를 빠르게 찾을 수 있어요.",
    icon: "📖",
    tag: "암기노트",
  },
  {
    title: "다과목 지원",
    description:
      "부동산학개론, 민법, 공인중개사법 등 1·2차 과목을 선택해 학습. 과목별 기출과 커리큘럼이 준비되어 있어요.",
    icon: "🎯",
    tag: "과목",
  },
];

/** 앱 학습 모드 요약 */
export const STUDY_MODES = [
  { label: "연도별 기출", description: "2016~2025년 기출 O/X" },
  { label: "목차별 학습", description: "편·장·소분류 커리큘럼" },
  { label: "랜덤 시험", description: "출제 빈도 반영 5~40문항" },
  { label: "빈칸 채우기", description: "핵심 문장 암기" },
];

/** 지원 과목 */
export const SUBJECTS = [
  { name: "부동산학개론", round: "1차", status: "available" as const },
  { name: "민법 및 민사특별법", round: "1차", status: "available" as const },
  {
    name: "공인중개사법령 및 실무",
    round: "2차",
    status: "available" as const,
  },
  { name: "부동산공시법령", round: "2차", status: "available" as const },
  { name: "부동산세법", round: "2차", status: "available" as const },
  { name: "부동산공법", round: "2차", status: "available" as const },
];

export const STATS = [
  { label: "지원 과목", value: "6" },
  { label: "기출 연도", value: "10년+" },
  { label: "학습 모드", value: "4가지" },
];

export const HIGHLIGHTS = [
  { label: "AI 질문", value: "자동 작성" },
  { label: "기출 O/X", value: "연도·목차별" },
  { label: "개념카드", value: "주제별" },
];

export const FAQ_ITEMS = [
  {
    question: "홈페이지에서 가장 먼저 뭘 하면 되나요?",
    answer:
      "학습 홈(/)에서 「기출 올인원」이나 「기출문제」 중 한 과목을 고르면 됩니다. 로그인 없이도 무료 범위까지 바로 볼 수 있어요.",
  },
  {
    question: "기출 올인원과 기출문제는 어떻게 다른가요?",
    answer:
      "기출 올인원은 주제(개념) 단위로 정리·학습맵·기출 지문을 보는 곳이고, 기출문제는 연도·문항 단위로 O/X를 푸는 곳입니다. 같은 과목을 두 방식으로 이어 공부할 수 있어요.",
  },
  {
    question: "무엇을 무료로 쓸 수 있나요?",
    answer:
      "홈페이지는 전부 무료입니다. 6과목 기출 전 연도 해설, 기출 올인원 개념, 랜덤·오답노트·복습·시험 모드, 북마크, 복습 PDF를 모두 쓸 수 있어요. 커뮤니티·자료실·뉴스 읽기는 로그인 없이도 가능합니다.",
  },
  {
    question: "로그인하면 뭐가 달라지나요?",
    answer:
      "로그인만 하면 됩니다. 결제는 없어요. 해설·오답노트·북마크·랜덤·복습·PDF 다운로드, 풀이 기록, 커뮤니티·자료실 글쓰기까지 홈페이지 기능은 전부 무료로 열립니다. Google 또는 카카오 계정으로 시작할 수 있습니다.",
  },
  {
    question: "돈을 내야 하는 건 뭔가요?",
    answer:
      "홈페이지에서는 없습니다. 과목을 구매해야 하는 것은 PC앱(app.bomgichul.com)과 「봄기출 공인중개사」 모바일 앱(App Store·Google Play)뿐이에요.",
  },
  {
    question: "PC앱은 뭐고 주소는 어디인가요?",
    answer:
      "큰 화면용 학습 앱입니다. https://app.bomgichul.com 으로 들어가며, 모바일 앱에서 구매한 과목을 코드로 등록해 이용합니다.",
  },
  {
    question: "AI 질문 버튼은 무엇을 하나요?",
    answer:
      "기출 문항의 지문·보기·해설을 바탕으로 ChatGPT·Gemini·Claude에 바로 물어볼 문장을 만들어 줍니다. AI에게 ‘뭘 물어봐야 할지’를 대신 정리해 주는 기능이에요.",
  },
  {
    question: "커뮤니티와 자료실의 차이는요?",
    answer:
      "커뮤니티는 글·댓글로 질문과 정보를 나누는 게시판이고, 자료실은 PDF·노트·요약 같은 파일을 올리거나 받는 공간입니다. 둘 다 읽기는 열려 있고, 작성·업로드는 로그인이 필요합니다.",
  },
];
export const SORT_OPTIONS = [
  { value: "latest", label: "최신순" },
  { value: "popular", label: "인기순" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

/** 봄기출 PC앱 (ox-quiz-app 웹 배포) */
export const PC_APP_URL = "https://app.bomgichul.com";
export const PUBLIC_SERVICE_PC_APP_URL = "https://ox-admin-quiz-app.vercel.app";

export type NavChildLink = { href: string; label: string };

export type NavGroupLink = {
  label: string;
  href?: string;
  children: NavChildLink[];
};

export type NavLinkItem = NavChildLink | NavGroupLink;

export function isNavGroup(link: NavLinkItem): link is NavGroupLink {
  return "children" in link;
}

export function navGroupKey(link: NavGroupLink): string {
  return link.href ?? link.label;
}

export function flattenNavLinks(links: NavLinkItem[]): NavChildLink[] {
  return links.flatMap((link) =>
    isNavGroup(link)
      ? [
          ...(link.href ? [{ href: link.href, label: link.label }] : []),
          ...link.children,
        ]
      : [link],
  );
}

export const NAV_LINKS: NavLinkItem[] = [
  { href: "/", label: "시험 선택" },
  {
    label: "학습",
    children: [
      { href: "/public-service", label: "공무원" },
      { href: "/real-estate", label: "공인중개사" },
      { href: "/police", label: "경찰공무원" },
      { href: "/firefighter", label: "소방공무원" },
      { href: "/housing", label: "주택관리사" },
      { href: "/social-worker", label: "사회복지사 1급" },
      { href: "/gugeo", label: "공무원 국어" },
      { href: "/haengjeongsa", label: "행정사" },
      { href: "/semusa", label: "세무사" },
      { href: "/sanan", label: "산업안전지도사" },
      { href: "/sonhae", label: "손해평가사" },
      { href: "/nomusa", label: "공인노무사" },
      { href: "/gyeongbi", label: "경비지도사" },
      { href: "/gamjeong", label: "감정평가사" },
      { href: "/mullyu", label: "물류관리사" },
      { href: "/youth", label: "청소년상담사" },
    ],
  },
  {
    href: "/community",
    label: "커뮤니티",
    children: [
      { href: "/community", label: "게시판" },
      { href: "/community?category=law_update", label: "법령정보" },
      { href: "/archive", label: "자료실" },
      { href: "/faq", label: "FAQ" },
      { href: "/ranks", label: "바다 레벨" },
      { href: "/news", label: "뉴스" },
    ],
  },
  { href: PC_APP_URL, label: "공인중개사 PC앱" },
];

/** 공인중개사 시험 일정 (한국산업인력공단·Q-Net 공고 기준) */
export const BROKER_EXAM_SCHEDULE = [
  {
    round: 37,
    year: 2026,
    label: "2026년 제37회",
    examDate: "2026-10-31",
    registrationStart: "2026-08-03",
    registrationEnd: "2026-08-07",
    resultDate: "2026-12-02",
    note: "1·2차 동시 시행 · 1차 09:30 / 2차 13:00·15:30",
  },
] as const;

export const DIARY_MOODS = [
  { value: "great", label: "최고", emoji: "🔥" },
  { value: "good", label: "좋음", emoji: "😊" },
  { value: "okay", label: "보통", emoji: "😐" },
  { value: "tired", label: "피곤", emoji: "😴" },
  { value: "hard", label: "힘듦", emoji: "😓" },
] as const;

export type DiaryMood = (typeof DIARY_MOODS)[number]["value"];

export const DIARY_MOOD_MAP = Object.fromEntries(
  DIARY_MOODS.map((m) => [m.value, m.label]),
) as Record<DiaryMood, string>;

export const ARCHIVE_RESOURCE_TYPES = [
  { value: "all", label: "전체" },
  { value: "past_exam", label: "기출" },
  { value: "note", label: "노트" },
  { value: "summary", label: "요약" },
  { value: "other", label: "기타" },
] as const;

export type ArchiveResourceType =
  (typeof ARCHIVE_RESOURCE_TYPES)[number]["value"];

export const ARCHIVE_SUBJECTS = [
  { value: "all", label: "전체 과목" },
  { value: "realestate", label: "부동산학개론" },
  { value: "civillaw", label: "민법" },
  { value: "broker-law", label: "공인중개사법" },
  { value: "registry-law", label: "부동산공시법" },
  { value: "realestate-tax", label: "부동산세법" },
  { value: "realestate-public-law", label: "부동산공법" },
  { value: "other", label: "기타" },
] as const;

export type ArchiveSubject = (typeof ARCHIVE_SUBJECTS)[number]["value"];

export const ARCHIVE_SUBJECTS_POLICE = [
  { value: "all", label: "전체 과목" },
  { value: "constitution", label: "헌법" },
  { value: "criminal-law", label: "형사법" },
  { value: "police-science", label: "경찰학" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_HOUSING = [
  { value: "all", label: "전체 과목" },
  { value: "accounting", label: "회계원리" },
  { value: "facilities", label: "공동주택시설개론" },
  { value: "civil-law", label: "민법" },
  { value: "housing-law", label: "주택관리관계법규" },
  { value: "housing-admin", label: "공동주택관리실무" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_PUBLIC_SERVICE = [
  { value: "all", label: "전체 과목" },
  { value: "hangjunghak", label: "행정학개론" },
  { value: "haengjeongbeop", label: "행정법총론" },
  { value: "gyoyukhak", label: "교육학개론" },
  { value: "nodongbeop", label: "노동법개론" },
  { value: "gukjebeop", label: "국제법개론" },
  { value: "bokji", label: "사회복지학개론" },
  { value: "sebeop", label: "세법개론" },
  { value: "jibangsebeop", label: "지방세법" },
  { value: "hoegyehak", label: "회계학" },
  { value: "gwansebeop", label: "관세법개론" },
  { value: "hoegyewonri", label: "회계원리" },
  { value: "gyojeonghak", label: "교정학개론" },
  { value: "hyeongsogaeron", label: "형사소송법개론" },
  { value: "hyeongbeop", label: "형법" },
  { value: "hyeongso", label: "형사소송법" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_FIREFIGHTER = [
  { value: "all", label: "전체 과목" },
  { value: "sobang", label: "소방학개론" },
  { value: "sobangbeop", label: "소방관계법규" },
  { value: "haengjeongbeop", label: "행정법총론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_SOCIAL_WORKER = [
  { value: "all", label: "전체 과목" },
  { value: "human-behavior", label: "인간행동과 사회환경" },
  { value: "research", label: "사회복지조사론" },
  { value: "practice", label: "사회복지실천론" },
  { value: "practice-skills", label: "사회복지실천기술론" },
  { value: "community", label: "지역사회복지론" },
  { value: "policy", label: "사회복지정책론" },
  { value: "administration", label: "사회복지행정론" },
  { value: "law", label: "사회복지법제론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_ENGLISH = [
  { value: "all", label: "전체 과목" },
  { value: "english", label: "영어" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_GUGEO = [
  { value: "all", label: "전체 과목" },
  { value: "gugeo", label: "국어" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_HAENGJEONGSA = [
  { value: "all", label: "전체 과목" },
  { value: "minbeop", label: "민법" },
  { value: "haengjeongbeop", label: "행정법" },
  { value: "haengjeonghak", label: "행정학개론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_SEMUSA = [
  { value: "all", label: "전체 과목" },
  { value: "jaejeonghak", label: "재정학" },
  { value: "sebeopgaeron", label: "세법학개론" },
  { value: "hoegyegaeron", label: "회계학개론" },
  { value: "sangbeop", label: "상법" },
  { value: "minbeop", label: "민법" },
  { value: "haengjeongsosong", label: "행정소송법" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_SANAN = [
  { value: "all", label: "전체 과목" },
  { value: "sanbeop", label: "산업안전보건법령" },
  { value: "sanil", label: "산업안전일반" },
  { value: "gieop", label: "기업진단·지도" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_GYEONGBI = [
  { value: "all", label: "전체 과목" },
  { value: "beophak", label: "법학개론" },
  { value: "mingan", label: "민간경비론" },
  { value: "gyeongbibeop", label: "경비업법" },
  // 소방공무원 「소방학개론」(sobang)과 값이 겹치면 ARCHIVE_SUBJECT_MAP 에서 한쪽 이름이 덮인다
  { value: "sobanghak", label: "소방학" },
  { value: "beomjoe", label: "범죄학" },
  { value: "gyeongho", label: "경호학" },
  { value: "gigye", label: "기계경비개론" },
  { value: "gigyeseolgye", label: "기계경비기획 및 설계" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_GAMJEONG = [
  { value: "all", label: "전체 과목" },
  // 민법·경제학원론은 세무사·공인노무사와 값과 이름이 같다(같은 과목) — 이름이 덮여도 그대로다
  { value: "minbeop", label: "민법" },
  { value: "gyeongje", label: "경제학원론" },
  { value: "budongsan", label: "부동산학원론" },
  { value: "beopgyu", label: "감정평가관계법규" },
  { value: "hoegye", label: "회계학" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_MULLYU = [
  { value: "all", label: "전체 과목" },
  { value: "gwalli", label: "물류관리론" },
  { value: "unsong", label: "화물운송론" },
  { value: "gukje", label: "국제물류론" },
  { value: "bogwan", label: "보관하역론" },
  // 감정평가사 「감정평가관계법규」(beopgyu)와 값이 겹치면 ARCHIVE_SUBJECT_MAP 에서 한쪽 이름이 덮인다
  { value: "mullyubeopgyu", label: "물류관련법규" },
  { value: "other", label: "기타" },
] as const;

/** 1·2·3급 22과목 — 한 목록에 섞여 뜨므로 이름에 급수를 붙인다(앱 registry.js 의 fullLabel) */
export const ARCHIVE_SUBJECTS_YOUTH = [
  { value: "all", label: "전체 과목" },
  { value: "g1_sagye", label: "1급 상담사 교육 및 사례지도" },
  { value: "g1_beop", label: "1급 청소년 관련 법과 행정" },
  { value: "g1_yeongu", label: "1급 상담연구방법론의 실제" },
  { value: "g1_bihaeng", label: "1급 비행상담" },
  { value: "g1_seong", label: "1급 성상담" },
  { value: "g1_yakmul", label: "1급 약물상담" },
  { value: "g1_wigi", label: "1급 위기상담" },
  { value: "g2_iron", label: "2급 청소년 상담의 이론과 실제" },
  { value: "g2_yeongu", label: "2급 상담연구방법론의 기초" },
  { value: "g2_cheukjeong", label: "2급 심리측정 평가의 활용" },
  { value: "g2_isang", label: "2급 이상심리" },
  { value: "g2_jinro", label: "2급 진로상담" },
  { value: "g2_jipdan", label: "2급 집단상담" },
  { value: "g2_gajok", label: "2급 가족상담" },
  { value: "g2_hakeop", label: "2급 학업상담" },
  { value: "g3_baldal", label: "3급 발달심리" },
  { value: "g3_jipdan", label: "3급 집단상담의 기초" },
  { value: "g3_cheukjeong", label: "3급 심리측정 및 평가" },
  { value: "g3_sangdam", label: "3급 상담이론" },
  { value: "g3_hakseup", label: "3급 학습이론" },
  { value: "g3_ihae", label: "3급 청소년이해론" },
  { value: "g3_suryeon", label: "3급 청소년수련활동론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_SONHAE = [
  { value: "all", label: "전체 과목" },
  // 세무사 「상법」(sangbeop)과 값이 겹치면 ARCHIVE_SUBJECT_MAP 에서 한쪽 이름이 덮인다
  { value: "bohumsangbeop", label: "「상법」 보험편" },
  { value: "nongeoeop", label: "농어업재해보험법령" },
  { value: "nonghak", label: "농학개론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_NOMUSA = [
  { value: "all", label: "전체 과목" },
  { value: "nodong1", label: "노동법(1)" },
  { value: "nodong2", label: "노동법(2)" },
  { value: "minbeop", label: "민법" },
  { value: "sahoeboheom", label: "사회보험법" },
  { value: "gyeongyeong", label: "경영학개론" },
  { value: "gyeongje", label: "경제학원론" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_SUBJECTS_HISTORY = [
  { value: "all", label: "전체 과목" },
  { value: "advanced", label: "심화" },
  { value: "basic", label: "기본" },
  { value: "other", label: "기타" },
] as const;

export const ARCHIVE_RESOURCE_TYPE_MAP: Record<string, string> = {
  past_exam: "기출",
  note: "노트",
  summary: "요약",
  other: "기타",
};

export const ARCHIVE_SUBJECT_MAP: Record<string, string> = Object.fromEntries([
  ...ARCHIVE_SUBJECTS.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_POLICE.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_FIREFIGHTER.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_HOUSING.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_PUBLIC_SERVICE.filter((s) => s.value !== "all").map(
    (s) => [s.value, s.label],
  ),
  ...ARCHIVE_SUBJECTS_SOCIAL_WORKER.filter((s) => s.value !== "all").map(
    (s) => [s.value, s.label],
  ),
  ...ARCHIVE_SUBJECTS_ENGLISH.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_GUGEO.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_HAENGJEONGSA.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_SEMUSA.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_SANAN.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_SONHAE.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_NOMUSA.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_GYEONGBI.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_GAMJEONG.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_MULLYU.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_YOUTH.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
  ...ARCHIVE_SUBJECTS_HISTORY.filter((s) => s.value !== "all").map((s) => [
    s.value,
    s.label,
  ]),
]);

export function archiveSubjectsForScope(scope: string) {
  switch (scope) {
    case "police":
      return [...ARCHIVE_SUBJECTS_POLICE];
    case "firefighter":
      return [...ARCHIVE_SUBJECTS_FIREFIGHTER];
    case "housing":
      return [...ARCHIVE_SUBJECTS_HOUSING];
    case "public_service":
      return [...ARCHIVE_SUBJECTS_PUBLIC_SERVICE];
    case "social_worker":
      return [...ARCHIVE_SUBJECTS_SOCIAL_WORKER];
    case "english":
      return [...ARCHIVE_SUBJECTS_ENGLISH];
    case "gugeo":
      return [...ARCHIVE_SUBJECTS_GUGEO];
    case "haengjeongsa":
      return [...ARCHIVE_SUBJECTS_HAENGJEONGSA];
    case "semusa":
      return [...ARCHIVE_SUBJECTS_SEMUSA];
    case "sanan":
      return [...ARCHIVE_SUBJECTS_SANAN];
    case "sonhae":
      return [...ARCHIVE_SUBJECTS_SONHAE];
    case "nomusa":
      return [...ARCHIVE_SUBJECTS_NOMUSA];
    case "gyeongbi":
      return [...ARCHIVE_SUBJECTS_GYEONGBI];
    case "gamjeong":
      return [...ARCHIVE_SUBJECTS_GAMJEONG];
    case "mullyu":
      return [...ARCHIVE_SUBJECTS_MULLYU];
    case "youth":
      return [...ARCHIVE_SUBJECTS_YOUTH];
    case "history":
      return [...ARCHIVE_SUBJECTS_HISTORY];
    default:
      return [...ARCHIVE_SUBJECTS];
  }
}

export function defaultArchiveSubject(scope: string) {
  switch (scope) {
    case "police":
      return "constitution";
    case "firefighter":
      return "sobang";
    case "housing":
      return "accounting";
    case "public_service":
      return "hangjunghak";
    case "social_worker":
      return "human-behavior";
    case "english":
      return "english";
    case "gugeo":
      return "gugeo";
    case "haengjeongsa":
      return "minbeop";
    case "semusa":
      return "jaejeonghak";
    case "sanan":
      return "sanbeop";
    case "sonhae":
      return "bohumsangbeop";
    case "nomusa":
      return "nodong1";
    case "gyeongbi":
      return "beophak";
    case "gamjeong":
      return "minbeop";
    case "mullyu":
      return "gwalli";
    case "youth":
      // 앱 registry.js 의 DEFAULT_SUBJECT_ID 와 같다
      return "g2_iron";
    case "history":
      return "advanced";
    default:
      return "realestate";
  }
}

/** 기출문제 해설 페이지(/exam)에서 다루는 실제 시험 과목 — ARCHIVE_SUBJECTS 중 "all"/"other" 제외 */
export const EXAM_SUBJECTS = ARCHIVE_SUBJECTS.filter(
  (s) => s.value !== "all" && s.value !== "other",
) as { value: Exclude<ArchiveSubject, "all" | "other">; label: string }[];

/** 과목별 랜딩 페이지(/subjects/[subject]) 소개 문구 */
export const SUBJECT_LANDING_INFO: Record<
  Exclude<ArchiveSubject, "all">,
  { round: "1차" | "2차"; description: string }
> = {
  realestate: {
    round: "1차",
    description:
      "부동산학개론 기출 O/X와 자료를 연도별·목차별로 모아뒀습니다. 부동산 시장론·정책론·투자론까지 한 번에 학습하세요.",
  },
  civillaw: {
    round: "1차",
    description:
      "민법 및 민사특별법 기출 O/X와 판례 요약. 의사표시·대리·물권변동 등 자주 출제되는 쟁점 위주로 정리했습니다.",
  },
  "broker-law": {
    round: "2차",
    description:
      "공인중개사법령 및 실무 기출과 자료. 중개계약·중개보수·행정처분 등 실무 관련 조문을 집중적으로 학습하세요.",
  },
  "registry-law": {
    round: "2차",
    description:
      "부동산공시법령(부동산등기법·공간정보관리법) 기출 O/X와 자료를 모아뒀습니다.",
  },
  "realestate-tax": {
    round: "2차",
    description:
      "부동산세법 기출 O/X와 자료. 취득세·재산세·양도소득세 등 세목별로 정리했습니다.",
  },
  "realestate-public-law": {
    round: "2차",
    description:
      "부동산공법(국토계획법·도시개발법 등) 기출 O/X와 자료를 목차별로 확인하세요.",
  },
  other: {
    round: "2차",
    description: "기타 공인중개사 수험 자료를 모아뒀습니다.",
  },
};

export const MAX_FILE_SIZE_MB = 20;
/** MP4만 별도 용량 제한 */
export const MAX_MP4_FILE_SIZE_MB = 100;
export const MAX_FILES_PER_POST = 5;
export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "text/plain",
  "text/csv",
  "application/csv",
  "application/hwp",
  "application/x-hwp",
  "video/mp4",
];
