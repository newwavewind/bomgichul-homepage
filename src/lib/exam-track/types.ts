/** 앱 taxonomy 레지스트리의 단원 하나 — 지문의 taxonomy_unit_id 가 가리키는 곳 */
export interface ExamTrackTaxonomyUnit {
  unitId: string;
  category: string;
  subcategory: string;
}

export interface ExamTrackConcept {
  slug: string;
  chapterKo?: string;
  sectionKo?: string;
  category: string;
  subcategory: string;
  titleKo: string;
  titleEn?: string;
  definition: string;
  intuition?: string;
  keyPoints?: string[];
  pitfalls?: string | string[];
  example?: string;
  pitfallCards?: { wrong: string; correct: string }[];
  questionRefs?: { examId?: string; year: number; sourceCode?: string; questionNo: number }[];
  sources?: ConceptSourceValue[];
  parentSlug?: string;
  amendmentNotice?: string;
  compareCard?: ConceptCompareCard;
  deepDive?: ConceptDeepDiveItem[];
  processFlow?: string[];
  typologyTable?: ConceptTypologyTable;
  spectrum?: ConceptSpectrum;
}

export type ConceptSourceValue =
  | string
  | { id?: string; type?: string; title?: string; name?: string; locator?: string; article?: string; status?: string; verifiedAt?: string; via?: string };

export interface ConceptCompareCard {
  title?: string;
  left: { title: string; body: string };
  right: { title: string; body: string };
}

export interface ConceptDeepDiveItem { title: string; body: string }
export interface ConceptTypologyTable {
  title?: string;
  columns?: string[];
  headers?: string[];
  rows: { label: string; cells: Array<string | string[]>; tone?: string; toneLabel?: string }[];
}
export interface ConceptSpectrum {
  title?: string;
  leftLabel?: string;
  rightLabel?: string;
  points: Array<string | { label: string; position?: number; desc?: string }>;
}

/** 해설 근거 링크(한국사 — 대백과·우리역사넷 등). 사실 확인용 출처 */
export interface ExplanationSource {
  label: string;
  url: string;
}

export interface ExamTrackExamItem {
  key: string;
  label?: string;
  text: string;
  answer?: "O" | "X" | string;
  explanation?: string;
  /** 해설 기록의 마지막 버전 — 고친 적이 있을 때만(scripts/sync-explanation-history.mjs) */
  explanationVersion?: number;
  sources?: ExplanationSource[];
  taxonomy_unit_id?: string;
  /** 공무원 영어 — 그 선지 낱말의 뜻 */
  translation?: string;
  /** 그래프·도면처럼 글이 아닌 선지(산업안전지도사·공인노무사) */
  image?: string;
  /** 선지 글 안 밑줄 자리 `[시작, 끝)` — 「밑줄 친 부분이 …」 문항(국어·영어) */
  underlines?: [number, number][];
}

/** 주관식(단답형) 문항의 빈칸 하나 — 지문의 ( ㄱ ) 자리와 그 정답 */
export interface ExamTrackExamBlank {
  label: string;
  answer: string;
  type?: string;
}

/**
 * 한국사능력검정의 「핵심 개념」 카드.
 *
 * 문항마다 한 장씩 붙는 독립 카드다. 다른 시험의 개념(ExamTrackConcept)이 단원 단위로
 * 따로 존재하는 것과 달리, 이쪽은 그 문항이 묻는 것을 그 자리에서 풀어 준다.
 * 블록 유형은 앱과 같다 — p(문단) · stack(카드) · timeline(연표) · compare(대조) · callout(강조).
 * 표(table)는 모바일에서 읽기 어려워 앱에서 이미 걷어냈으므로 여기에도 없다.
 */
export type HistoryConceptBlock =
  | { 유형: "p"; 글: string }
  | { 유형: "callout"; 글: string }
  | { 유형: "timeline"; 사건: { 때: string; 일: string }[] }
  | { 유형: "compare"; 묶음: { 이름: string; 항목: string[] }[] }
  | { 유형: "stack"; 카드: { 이름: string; 행: { 라벨: string; 값: string }[] }[] };

export interface HistoryConceptNote {
  제목: string;
  블록: HistoryConceptBlock[];
  sources?: ExplanationSource[];
}

/** 문항에 딸린 자료 이미지 (한국사 사료·지도·사진) */
export interface ExamTrackMaterial {
  pdf?: string;
  image: string;
  width?: number;
  height?: number;
  /** The original image contains the complete passageText transcription. */
  passageTextIsTranscript?: boolean;
  /** 시험지 지문 그림(공무원 영어) — 칸 폭에 맞춰 그리되 이 폭(px)을 넘지 않는다. 글자가 본문 글 크기로 보이게 한 값. */
  displayWidth?: number;
  /** 실제 시험지에서 발문과 자료 전체를 함께 추출한 이미지. */
  originalPaper?: boolean;
  /** 그림을 글로 옮긴 설명(감정평가사 figure_alt) — 대체 글 */
  alt?: string;
}

export type ExamTrackTableCell =
  | string
  | { text?: string; colSpan?: number; rowSpan?: number; align?: "left" | "center"; underlines?: [number, number][] };

export interface ExamTrackTable {
  caption?: string;
  lead?: string;
  headers?: string[];
  headerRows?: Array<Array<string | { text?: string; colSpan?: number; rowSpan?: number; underlines?: [number, number][] }>>;
  rows: ExamTrackTableCell[][];
  notes?: string[];
}

export interface ExamTrackExam {
  id: string;
  year: number;
  sourceCode: string;
  source?: string;
  questionNo: number;
  /** 한국사 — 문항 자료 이미지 */
  material?: ExamTrackMaterial;
  /**
   * 과목 머리 안내문 — 시험지가 과목 첫머리에 한 번 적는 공통 전제(감정평가사 회계학:
   * 「회계기간 1월 1일~12월 31일 · K-IFRS 적용 · 법인세 언급이 없으면 법인세 효과 무시」).
   * 계산 문항의 답이 이 전제에 달려 있어 앱처럼 문항 위에 「과목 공통 전제 보기」로 싣는다.
   */
  notice?: string;
  /** 발문 뒤 자료 줄(앱 material_lines)을 한 줄씩 지킨다 — 모형 식처럼 ○ 없이 오는 줄 */
  keepStemLines?: boolean;
  /** 회계·법규 문항에 포함된 표 또는 복수 표 */
  table?: ExamTrackTable | ExamTrackTable[];
  /** 표 뒤에 이어지는 발문 */
  stemTail?: string;
  /** 연도·구분처럼 선택지에 공통으로 붙는 열 제목 */
  choiceHeaders?: string[];
  /** 한국사 — 문항별 핵심 개념 카드 */
  concept?: HistoryConceptNote;
  /** 한국사 — 회차·배점 */
  round?: number;
  points?: number;
  /** 주택관리사 2차는 객관식(objective)과 단답형 주관식(subjective)이 한 회차에 섞여 있다. */
  kind?: "objective" | "subjective";
  /** 주관식 전용 — 객관식의 stem/items 자리를 대신한다 */
  prompt?: string;
  passage?: string;
  blanks?: ExamTrackExamBlank[];
  explanation?: string;
  /** 단답형 해설 기록의 마지막 버전 */
  explanationVersion?: number;
  legalSources?: string[];
  /** 객관식 전용. 주관식 레코드에는 없다. */
  stem?: string;
  questionType?: string;
  correctChoice?: number;
  /** 복수정답·전항정답 — 확정답안이 정답으로 인정한 번호 전부 */
  correctChoices?: number[];
  /** 시험일과 그날 판 조문 주소 — scripts/sync-app-explanations.mjs 가 싣는다 */
  examDate?: string;
  lawVersions?: Record<string, string>;
  category?: string;
  subcategory?: string;
  explanationTopic?: string;
  explanationSummary?: string;
  items: ExamTrackExamItem[];
  comboChoices?: unknown[];
  /**
   * 공무원 영어 전용 — 지문 해석과 그 문항에서 챙길 어휘.
   *
   * 영어 기출에서 이 둘은 곁다리가 아니다. 선지 해설만 읽으면 「왜 답이
   * 이건지」는 알아도 지문이 무슨 말이었는지는 끝내 모른 채 넘어간다.
   */
  translation?: string;
  vocab?: ExamTrackVocabEntry[];
  /** 안내문·도표처럼 글이 아닌 지문을 글로 옮겨 둔 것 */
  passageText?: string;
  /**
   * 공무원 영어 — 밑줄 친 구간 `[start, end)` (stem 문자열 offset).
   * 「밑줄 친 부분의 의미」처럼 밑줄이 곧 문제인 문항에 쓴다.
   */
  underlines?: [number, number][];
}

/** 공무원 영어 — 문항에 딸린 어휘 한 항목 */
export interface ExamTrackVocabEntry {
  term: string;
  meaning: string;
  level?: string;
  kind?: string;
  otherMeanings?: string;
  example?: string;
  exampleTranslation?: string;
}

export interface ExamTrackSubjectContent {
  subject: { id: string; label: string; track: string };
  years: number[];
  sources: string[];
  concepts: ExamTrackConcept[];
  exams: ExamTrackExam[];
  /** 공무원 트랙만 보유. 지문의 taxonomy_unit_id 를 단원으로 해석하는 표. */
  taxonomyUnits?: ExamTrackTaxonomyUnit[];
}

export interface ExamTrackManifestItem {
  id: string;
  label: string;
  track: string;
  conceptCount: number;
  examCount: number;
  years?: number[];
  sources?: string[];
}

export interface ExamTrackConfig {
  id:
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
    | "youth";
  label: string;
  shortLabel: string;
  basePath: string;
  eyebrow: string;
  hubTitle: string;
  hubDescription: string;
  communityScope:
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
    | "youth";
  communityTitle: string;
  sessionEyebrow: string;
  educationalLevel: string;
  aboutName: string;
}
