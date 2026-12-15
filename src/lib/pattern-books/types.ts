export type PatternSource = {
  label: string;
  href?: string;
  body?: string;
  /** 한국사 — 이 패턴과 이어지는 원문 대목 요약(앱 사료 한국사 12-14) */
  point?: string;
  /** 한국사 — 근거 글의 한능검 심화 범위 요약·자주 나오는 사실(정본 sourceArticles 에서 화면에 보낼 때 풀어 담는다) */
  summary?: string;
  facts?: string[];
};

/** 한국사 근거 글 요약(앱 sourceArticles.json, href 열쇠) — 정본에 책 한 번만 */
export type PatternSourceArticle = { summary: string; facts?: string[] };

export type PatternVisual =
  | { type: "table"; title?: string; headers: string[]; rows: string[][] }
  | { type: "flow" | "timeline"; title?: string; steps: { label: string; text: string }[] };

export type PatternExamReference = {
  id: string;
  label: string;
  href?: string;
  stem?: string;
  material?: string;
  images?: { src: string; alt?: string }[];
  choices?: string[];
  answer?: string;
  explanation?: string;
  related?: boolean;
  proOnly?: boolean;
};

export type PatternTerm = {
  label: string;
  /** 칩 앞 이름(없으면 「용어」) — 공무원 영어의 「신호어」·「Reading Skill」 */
  kicker?: string;
  hanja?: string;
  description?: string;
  tip?: string;
  sources?: PatternSource[];
};

export type PatternFigure = {
  src: string;
  alt: string;
  caption?: string;
  credit?: string;
  href?: string;
  width?: number;
  height?: number;
};

/** 한국사 패턴 카드 「관련 사료」(앱 1.3.20 과 같은 고름·같은 그림 — 앱과 같은 공개 R2) */
export type PatternSaryo = {
  id: string; title: string; src: string; alt: string;
  captionTitle?: string; captionBody?: string; credit?: string; creditUrl?: string;
};

export type PatternRule = {
  id: string;
  number: number;
  title: string;
  statement: string;
  highlight?: string;
  trap?: string;
  concept: string[];
  visual?: PatternVisual;
  visuals?: PatternVisual[];
  figures?: PatternFigure[];
  sources?: PatternSource[];
  references?: PatternExamReference[];
  occurrenceCount?: number;
  /** 앱이 출제 수와 다른 잣대로 별을 매기는 책(공무원 영어: 6문항 이상 ★★★, 3~5 ★★, 1~2 ★). 없으면 출제 문항 수(최대 3) */
  stars?: number;
  primaryReferenceId?: string;
  terms?: PatternTerm[];
  /** 정본에는 id 만, 화면에 보낼 때 카드로 풀어 saryo 에 담는다 */
  saryoIds?: string[];
  saryo?: PatternSaryo[];
};

/** 한국사 책 절 머리 연표(앱 사료 한국사 1.3.20 과 같은 보강, 12-10) */
export type PatternEra = { text: string; source?: PatternSource };
export type PatternEraSplit = { label: string; years: string; source?: PatternSource };
export type PatternEraParallel = { country: string; label: string; years?: string; why?: string; source?: PatternSource; source2?: PatternSource };

export type PatternSection = {
  id: string;
  title: string;
  era?: PatternEra;
  eraSplit?: PatternEraSplit[];
  eraParallel?: PatternEraParallel[];
  intro: string[];
  examFocus: string[];
  visual?: PatternVisual;
  visuals?: PatternVisual[];
  background?: string[];
  backgroundSources?: PatternSource[];
  references?: PatternExamReference[];
  rules: PatternRule[];
};

export type PatternPreface = {
  title: string;
  intro: string[];
  sections: { title: string; paragraphs: string[] }[];
};

export type PatternBook = {
  site: string;
  id: string;
  title: string;
  examTitle: string;
  subtitle?: string;
  source?: string;
  preface?: PatternPreface;
  offerIds: string[];
  volumes: { id: string; title: string; sections: PatternSection[] }[];
  saryoCards?: Record<string, PatternSaryo>;
  sourceArticles?: Record<string, PatternSourceArticle>;
};

export type PatternSectionSummary = {
  id: string;
  title: string;
  patternCount: number;
  frequentCount: number;
  locked: boolean;
};

export type PatternBookContents = Omit<PatternBook, "volumes" | "offerIds"> & {
  patternCount: number;
  threeStarCount: number;
  examCount: number;
  sectionCount: number;
  volumes: { id: string; title: string; patternCount: number; frequentCount: number; sections: PatternSectionSummary[] }[];
};

export type PatternEdition = "basic" | "month" | "week";

export type PatternBookAccess = "granted" | "login" | "connect" | "unavailable";
