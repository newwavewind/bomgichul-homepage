import { pcQuestionLocation, pcQuestionOffers, type PcQuestionLocation } from "@/lib/pc-access/study-context";
import "server-only";
import { readingSource } from "@/lib/exam-track/reading";
import { getRealestateOriginalMaterial } from "@/lib/realestate-original-exam-materials";

import { EXAM_SUBJECTS } from "@/lib/constants";
import { CURRENT_NOTE } from "@/lib/current-note";
import { toExamOxCombos } from "@/lib/exam-track/combo-choices";
import { formatExamRefLabel } from "@/lib/exam-track/sourceLabel";
import {
  getExamQuestion,
  getExamQuestionsForSubject,
  type ExamSubject,
  type ExamQuestion,
} from "@/lib/exam-questions";
import { getEnglishSubject, ENGLISH_SUBJECT_IDS } from "@/lib/english-content";
import {
  getFirefighterSubject,
  FIREFIGHTER_SUBJECT_IDS,
} from "@/lib/firefighter-content";
import {
  getGamjeongSubject,
  GAMJEONG_SUBJECT_IDS,
} from "@/lib/gamjeong-content";
import { mullyuPaper } from "@/lib/mullyu-paper";
import { getMullyuSubject, MULLYU_SUBJECT_IDS } from "@/lib/mullyu-content";
import { getYouthSubject, YOUTH_SUBJECT_IDS } from "@/lib/youth-content";
import { getGugeoSubject, GUGEO_SUBJECT_IDS } from "@/lib/gugeo-content";
import {
  getGyeongbiSubject,
  GYEONGBI_SUBJECT_IDS,
} from "@/lib/gyeongbi-content";
import {
  getHaengjeongsaSubject,
  HAENGJEONGSA_SUBJECT_IDS,
} from "@/lib/haengjeongsa-content";
import { getHistorySubject, HISTORY_SUBJECT_IDS } from "@/lib/history-content";
import { getHousingSubject, HOUSING_SUBJECT_IDS } from "@/lib/housing-content";
import { getNomusaSubject, NOMUSA_SUBJECT_IDS } from "@/lib/nomusa-content";
import { getPoliceSubject, POLICE_SUBJECT_IDS } from "@/lib/police-content";
import {
  getPublicServiceSubject,
  PUBLIC_SERVICE_SUBJECT_IDS,
} from "@/lib/public-service-content";
import { getSananSubject, SANAN_SUBJECT_IDS } from "@/lib/sanan-content";
import { getSemusaSubject, SEMUSA_SUBJECT_IDS } from "@/lib/semusa-content";
import { readPcGlossaryLabels, readPcQuestionTraps } from "@/lib/pc-access/question-study";
import {
  getSocialWorkerSubject,
  SOCIAL_WORKER_SUBJECT_IDS,
} from "@/lib/social-worker-content";
import { getSonhaeSubject, SONHAE_SUBJECT_IDS } from "@/lib/sonhae-content";
import {
  DAILY_ROTATION_START_DATE,
  pickDailyIds,
  pickDailyIdsWithNextDate,
  type DailyRotation,
} from "@/lib/daily-challenge/pick";
import { getKSTDateString } from "@/lib/exam";
import { getDailyExam } from "@/lib/daily-challenge/exams";
import type { PocketOriginal } from "@/lib/pc-access/study";
import type { SeoExplanationQuestion } from "@/components/exam/ExamQuestionSeoExplanations";
import { scopeFromPathname } from "@/lib/exam-track/community";
import { examGlossaryTerms, findExamGlossaryDefinition, type ChoiceGlossary } from "@/lib/exam-glossary";
import { housingExplanationSources } from "@/lib/housing-explanation-sources";
import type {
  DailyChoice,
  DailyQuestion,
  DailyQuestionPresentation,
  DailyQuestionView,
  DailyReviewExplanation,
  DailyTAccount,
} from "@/lib/daily-challenge/types";
import type { ExamTrackMaterial, ExamTrackTable } from "@/lib/exam-track/types";
import type {
  ExamQuestionTable,
  ExamReferenceEntry,
} from "@/lib/exam-questions";
import type { UnderlineRange } from "@/lib/underlined-text";
import { itemsRepeatComboChoices } from "@/lib/daily-challenge/presentation";
import { getPublicServiceOriginalPaper } from "@/lib/public-service-original-papers";
import { originalPromptMaterial } from "@/lib/exam-track/original-paper";

export type { DailyChoice, DailyQuestion, DailyQuestionView };

type LooseExam = {
  subject?: string;
  id?: string;
  translation?: string;
  vocab?: import("@/lib/exam-track/types").ExamTrackVocabEntry[];
  kind?: string;
  stem?: string;
  year: number;
  questionNo: number;
  sourceCode?: string;
  round?: number;
  correctChoice?: number | string;
  correctChoices?: number[];
  items?: {
    key: string;
    label?: string;
    text?: string;
    explanation?: string;
    image?: string;
    translation?: string;
    /** 선지 글 안 밑줄 자리 — 「밑줄 친 부분이 …」 문항(국어·영어) */
    underlines?: [number, number][];
    sources?: SeoExplanationQuestion["items"][number]["sources"];
    /** 보기형 보기의 참(O)·거짓(X) */
    answer?: string;
  }[];
  comboChoices?: unknown[];
  explanationSummary?: string;
  examDate?: string;
  lawVersions?: Record<string, string>;
  notice?: string;
  passage?: string;
  passageText?: string;
  material?: ExamTrackMaterial & { figureFirst?: boolean };
  table?: ExamTrackTable | ExamTrackTable[] | ExamQuestionTable;
  tAccounts?: DailyTAccount[];
  stemTail?: string;
  leadEntries?: ExamReferenceEntry[];
  referenceEntries?: ExamReferenceEntry[];
  choiceHeaders?: string[];
  tableHeader?: string[];
  underlines?: UnderlineRange[];
  keepStemLines?: boolean;
  category?: string;
  subcategory?: string;
};

const pools = new Map<string, DailyQuestion[]>();

export function getDailyPool(slug: string): DailyQuestion[] {
  const cached = pools.get(slug);
  if (cached) return cached;
  const built = buildPool(slug);
  // Cloudflare Workers 는 메모리가 128MB 라 시험 두 개 분만 들고 있는다(Vercel 은 예전처럼 모두).
  if (process.env.NEXT_PUBLIC_HOSTING === "cloudflare" && pools.size >= 2) {
    pools.delete(pools.keys().next().value as string);
  }
  pools.set(slug, built);
  return built;
}

const DAILY_ELIGIBLE_WINDOW = 10;

/**
 * 시험별 매일 10문제 창이 바뀐 날. 바꾸는 날 전 날짜는 옛 창 그대로 출제·채점한다.
 *
 * 공인중개사 2026-12 — 제37회(2026)를 넣어 최근 10회분(27~36회, 2,000문항)에서
 * 최근 11회분(27~37회, 2,200문항)으로. 그 전 날짜는 37회를 빼고(maxRound 36) 옛 10회분.
 * 배포는 from 전날까지 마쳐야 한다(그날 연 문제와 채점이 갈리지 않게).
 */
type DailyPoolEra = { from: string; window: number; maxRound?: number };
// 사용자 결정(2026-12-02): 앱 2.3.64(제37회) 스토어 출시에 맞춰 「지금 바로」 전환 — 배포 다음 날(KST)부터 11개년.
// 오늘(12-02) 이미 연 문제·채점은 옛 10개년 그대로 두려고 다음 날로 잡았다.
export const REAL_ESTATE_ELEVEN_YEAR_FROM = "2026-12-03";
/**
 * 한국사 2026-12 — 제81회를 넣어 최신 10회분이 제71~80회에서 제72~81회로 바뀐다.
 * 그 전 날짜는 81회를 빼고(maxRound 80) 옛 10회분(71~80회).
 * 사용자 결정(2026-12-02): 81회를 매일 10문제에 넣는다. 다만 스토어의 옛 한국사 앱(1.3.12)은
 * 매일 10문제 자료 그림을 앱 안 문항(81회 없음)에서만 찾고 서버가 준 material 은 그리지 않아,
 * 81회 문항이 나오면 자료(사료·지도 그림) 없이 발문만 보인다. 그래서 81회가 든 앱이 스토어에
 * 나오기 전까지 먼 날짜로 묶어 둔다.
 * 전환: 앱 출시 뒤 이 값을 전환일(KST, 배포 다음 날 이후)로 바꾸고 `npx vitest run src/lib/daily-challenge` 를 돌려 배포한다.
 */
export const HISTORY_ROUND_81_FROM = "2099-01-01";
/**
 * 청소년상담사 2026-12 — 2026 제25회(22과목 550문항)를 넣어 최신 10회분이 제16~25회(2017~2026)가 된다.
 * 그 전 날짜는 25회를 빼고(maxRound 24) 지금까지와 같은 제16~24회(9회분 전부).
 * 사용자 결정(2026-12-02): 매일 10문제를 최신 10회분에서 낸다. 다만 스토어의 옛 청소년상담사 앱(1.0.10)은
 * 매일 10문제 자료 그림을 앱 안 문항(25회 없음)에서만 찾고 서버 글만 그려, 25회 2급 가족상담 70번(가계도 그림)이
 * 그림 없이 「다음 가계도에서 …」 발문만 보인다. 그래서 25회가 든 앱이 스토어에 나오기 전까지 먼 날짜로 묶어 둔다.
 * 전환: 앱 출시 뒤 이 값을 전환일(KST, 배포 다음 날 이후)로 바꾸고 `npx vitest run src/lib/daily-challenge` 를 돌려 배포한다.
 */
export const YOUTH_ROUND_25_FROM = "2099-01-01";
/**
 * 주택관리사 2026-12 — 2026 제29회(5과목 200문항, 객관식 168)를 넣는다. 실린 회차가 10개 미만이라
 * 최신 10회분 = 실린 제23~29회 전부. 그 전 날짜는 29회를 빼고(maxRound 28) 지금까지와 같은 제23~28회.
 * 스토어의 옛 앱(2.3.46)은 29회 문항을 서버 글·표로 그린다. 빠지는 것은 공동주택시설개론 60번의 벽체 도해 한 장인데,
 * 치수(가로 10 m × 세로 4 m, 창 5 m × 2 m)가 발문에 다 있어 풀이에 모자람이 없다. 선지 머리(회계원리 5문항의
 * 「총포괄이익·당기순이익」 등)는 옛 회차에서도 앱 매일 10문제가 그리지 않던 것이라 달라지지 않는다.
 * 사용자 결정(2026-12-02): 배포 다음 날(KST)부터 — 오늘 이미 연 문제·채점은 옛 창 그대로 둔다.
 */
export const HOUSING_ROUND_29_FROM = "2026-12-03";
const DAILY_POOL_ERAS: Record<string, DailyPoolEra[]> = {
  "real-estate": [
    { from: "0000-00-00", window: DAILY_ELIGIBLE_WINDOW, maxRound: 36 },
    { from: REAL_ESTATE_ELEVEN_YEAR_FROM, window: 11 },
  ],
  history: [
    { from: "0000-00-00", window: DAILY_ELIGIBLE_WINDOW, maxRound: 80 },
    { from: HISTORY_ROUND_81_FROM, window: DAILY_ELIGIBLE_WINDOW },
  ],
  youth: [
    { from: "0000-00-00", window: DAILY_ELIGIBLE_WINDOW, maxRound: 24 },
    { from: YOUTH_ROUND_25_FROM, window: DAILY_ELIGIBLE_WINDOW },
  ],
  housing: [
    { from: "0000-00-00", window: DAILY_ELIGIBLE_WINDOW, maxRound: 28 },
    { from: HOUSING_ROUND_29_FROM, window: DAILY_ELIGIBLE_WINDOW },
  ],
};

function dailyEraOn(slug: string, dateKey: string): DailyPoolEra {
  let era: DailyPoolEra = { from: "0000-00-00", window: DAILY_ELIGIBLE_WINDOW };
  for (const candidate of DAILY_POOL_ERAS[slug] ?? []) {
    if (candidate.from <= dateKey) era = candidate;
  }
  return era;
}

/** 그날 출제에 쓸 수 있는 과목 전체 문제(창 바꿈 전 날짜면 뒤에 더한 회차를 뺀다). */
function subjectPoolOn(slug: string, subjectId: string, dateKey: string) {
  const era = dailyEraOn(slug, dateKey);
  return getDailyPool(slug).filter(
    (question) =>
      question.subjectId === subjectId &&
      (era.maxRound == null || question.round == null || question.round <= era.maxRound),
  );
}

/**
 * 회차(제N회)가 있으면 최신 N회분, 없으면 최근 N개년 — 앱 매일 10문제와 같은 창.
 * N 은 보통 10, 공인중개사는 REAL_ESTATE_ELEVEN_YEAR_FROM 부터 11. 한국사는 HISTORY_ROUND_81_FROM 전까지
 * 81회를 뺀 최신 10회분(71~80회), 그날부터 72~81회. 청소년상담사는 YOUTH_ROUND_25_FROM 전까지 제16~24회,
 * 그날부터 제16~25회. 주택관리사는 HOUSING_ROUND_29_FROM 전까지 제23~28회, 그날부터 제23~29회. dateKey 를 안 주면 오늘(KST).
 */
export function getDailyEligiblePool(
  slug: string,
  subjectId: string,
  dateKey: string = getKSTDateString(),
) {
  const window = dailyEraOn(slug, dateKey).window;
  const subjectPool = subjectPoolOn(slug, subjectId, dateKey);
  const rounds = [
    ...new Set(
      subjectPool
        .map((question) => question.round)
        .filter((round): round is number => typeof round === "number" && Number.isFinite(round)),
    ),
  ].sort((a, b) => b - a);
  if (rounds.length > 0) {
    const keep = new Set(rounds.slice(0, window));
    return subjectPool.filter(
      (question) => question.round != null && keep.has(question.round),
    );
  }
  const latestYear = Math.max(0, ...subjectPool.map((question) => question.year));
  return subjectPool.filter(
    (question) => question.year >= latestYear - (window - 1),
  );
}

/** 안내 문구의 「최근 N개년」 N — 보통 10, 공인중개사는 바꾸는 날부터 11. */
export function dailyYearWindow(slug: string, dateKey: string = getKSTDateString()) {
  return dailyEraOn(slug, dateKey).window;
}

const rotations = new Map<string, DailyRotation>();

/** 공식 10문제 순환 구간 — 창이 바뀐 날마다 한 구간(pick.ts 의 이어 받기). */
export function getDailyRotation(slug: string, subjectId: string): DailyRotation {
  const key = `${slug}\u0000${subjectId}`;
  const cached = rotations.get(key);
  if (cached) return cached;
  const starts = [
    DAILY_ROTATION_START_DATE,
    ...(DAILY_POOL_ERAS[slug] ?? [])
      .map((era) => era.from)
      .filter((from) => from > DAILY_ROTATION_START_DATE),
  ];
  const rotation = starts.map((from) => ({
    from,
    ids: getDailyEligiblePool(slug, subjectId, from).map((question) => question.id),
  }));
  rotations.set(key, rotation);
  return rotation;
}

export function dailyPoolUsesRounds(slug: string, subjectId: string) {
  return getDailyEligiblePool(slug, subjectId).some(
    (question) => typeof question.round === "number",
  );
}

/** 앱이 예전 과목 id 로 매일 10문제를 연다. 홈 과목 id 로 바꿔 같은 출제를 준다. */
const DAILY_SUBJECT_ALIASES: Record<string, Record<string, string>> = {
  police: {
    "broker-law": "police-science",
    "registry-law": "constitution",
    "realestate-tax": "criminal-law",
  },
  english: {
    english: "gong9",
  },
  history: {
    history: "simhwa",
  },
};

export function canonicalDailySubjectId(slug: string, subjectId: string) {
  return DAILY_SUBJECT_ALIASES[slug]?.[subjectId] ?? subjectId;
}

export function listDailySubjects(
  slug: string,
): { id: string; label: string }[] {
  if (slug === "real-estate") {
    return EXAM_SUBJECTS.map((subject) => ({
      id: subject.value,
      label: subject.label,
    }));
  }
  if (slug === "public-service") {
    return PUBLIC_SERVICE_SUBJECT_IDS.flatMap((id) => {
      const subject = getPublicServiceSubject(id);
      const label = subject?.subject.label;
      return label ? [{ id, label }] : [];
    });
  }
  const loader = TRACK_LOADERS[slug];
  if (!loader) return [];
  return loader.ids.flatMap((id) => {
    const subject = loader.get(id);
    const label = subject?.subject?.label;
    return label ? [{ id, label }] : [];
  });
}

export function getDailySet(
  slug: string,
  dateKey: string,
  mode: "ranked" | "practice",
  subjectId: string,
  practicePage = 1,
): DailyQuestion[] {
  const pool = dateKey < DAILY_ROTATION_START_DATE
    ? subjectPoolOn(slug, subjectId, dateKey)
    : getDailyEligiblePool(slug, subjectId, dateKey);
  const salt = `${slug}:${subjectId}`;
  const pageOffset =
    mode === "practice" ? normalizePracticePage(practicePage) : 0;
  const ids = pickDailyIds(
    dateKey < DAILY_ROTATION_START_DATE || pageOffset !== 0
      ? pool.map((question) => question.id)
      : getDailyRotation(slug, subjectId),
    dateKey,
    salt,
    10,
    pageOffset,
  );
  const byId = new Map(pool.map((question) => [question.id, question]));
  return ids.flatMap((id) => {
    const question = byId.get(id);
    return question ? [question] : [];
  });
}

export function getDailySetWithSchedule(
  slug: string,
  dateKey: string,
  mode: "ranked" | "practice",
  subjectId: string,
  practicePage = 1,
): DailyQuestionView[] {
  const legacy = dateKey < DAILY_ROTATION_START_DATE;
  const pool = legacy
    ? subjectPoolOn(slug, subjectId, dateKey)
    : getDailyEligiblePool(slug, subjectId, dateKey);
  const rotation = getDailyRotation(slug, subjectId);
  const salt = `${slug}:${subjectId}`;
  const pageOffset =
    mode === "practice" ? normalizePracticePage(practicePage) : 0;
  const picks = pickDailyIdsWithNextDate(
    legacy || pageOffset !== 0 ? pool.map((question) => question.id) : rotation,
    rotation,
    dateKey,
    salt,
    10,
    pageOffset,
  );
  const byId = new Map(pool.map((question) => [question.id, question]));
  return picks.flatMap(({ id, nextDateKey }) => {
    const question = byId.get(id);
    return question ? [toQuestionView(question, nextDateKey)] : [];
  });
}

function normalizePracticePage(value: number) {
  if (!Number.isSafeInteger(value) || value < 1) return 1;
  return Math.min(value, 1_000_000);
}

export function toQuestionView(
  question: DailyQuestion,
  nextDateKey: string | null = null,
): DailyQuestionView {
  const {
    correctKeys: _correctKeys,
    explanation: _explanation,
    translation: _translation,
    vocab: _vocab,
    ...view
  } = question;
  return { ...view, nextDateKey };
}

function buildPool(slug: string): DailyQuestion[] {
  if (slug === "real-estate") return buildRealEstate();
  if (slug === "public-service") {
    return PUBLIC_SERVICE_SUBJECT_IDS.flatMap((subjectId) => {
      const subject = getPublicServiceSubject(subjectId);
      if (!subject) return [];
      return subject.exams.flatMap((exam) =>
        fromTrackExam(
          "public-service",
          "public-service",
          subjectId,
          exam as LooseExam,
        ),
      );
    });
  }

  const meta = getDailyExam(slug);
  if (!meta?.trackId) return [];
  const loader = TRACK_LOADERS[slug];
  if (!loader) return [];
  return loader.ids.flatMap((subjectId) => {
    const subject = loader.get(subjectId);
    if (!subject) return [];
    return subject.exams.flatMap((exam) =>
      fromTrackExam(slug, meta.trackId!, subjectId, exam as LooseExam),
    );
  });
}

const TRACK_LOADERS: Record<
  string,
  {
    ids: string[];
    get: (
      id: string,
    ) => { exams: LooseExam[]; subject?: { label?: string } } | null;
  }
> = {
  police: { ids: POLICE_SUBJECT_IDS, get: (id) => getPoliceSubject(id) },
  firefighter: {
    ids: FIREFIGHTER_SUBJECT_IDS,
    get: (id) => getFirefighterSubject(id),
  },
  housing: { ids: HOUSING_SUBJECT_IDS, get: (id) => getHousingSubject(id) },
  "social-worker": {
    ids: SOCIAL_WORKER_SUBJECT_IDS,
    get: (id) => getSocialWorkerSubject(id),
  },
  history: { ids: HISTORY_SUBJECT_IDS, get: (id) => getHistorySubject(id) },
  english: { ids: ENGLISH_SUBJECT_IDS, get: (id) => getEnglishSubject(id) },
  gugeo: { ids: GUGEO_SUBJECT_IDS, get: (id) => getGugeoSubject(id) },
  haengjeongsa: {
    ids: HAENGJEONGSA_SUBJECT_IDS,
    get: (id) => getHaengjeongsaSubject(id),
  },
  semusa: { ids: SEMUSA_SUBJECT_IDS, get: (id) => getSemusaSubject(id) },
  sanan: { ids: SANAN_SUBJECT_IDS, get: (id) => getSananSubject(id) },
  sonhae: { ids: SONHAE_SUBJECT_IDS, get: (id) => getSonhaeSubject(id) },
  nomusa: { ids: NOMUSA_SUBJECT_IDS, get: (id) => getNomusaSubject(id) },
  gyeongbi: { ids: GYEONGBI_SUBJECT_IDS, get: (id) => getGyeongbiSubject(id) },
  gamjeong: { ids: GAMJEONG_SUBJECT_IDS, get: (id) => getGamjeongSubject(id) },
  mullyu: { ids: MULLYU_SUBJECT_IDS, get: (id) => getMullyuSubject(id) },
  // 청소년상담사는 1·2·3급 22과목이 과목 고르기 한 목록에 섞여 뜬다 — 이름 앞에 급수를 붙인다
  // (「2급 집단상담」·「3급 집단상담의 기초」. 앱 registry.js 의 fullLabel 과 같다).
  youth: {
    ids: YOUTH_SUBJECT_IDS,
    get: (id) => {
      const content = getYouthSubject(id);
      if (!content) return null;
      return {
        ...content,
        subject: { ...content.subject, label: `${content.subject.track} ${content.subject.label}` },
      };
    },
  },
};

function lookupExplanationExam({site, subject, year, source, no}: PcQuestionLocation): LooseExam | undefined {
  if (site === "real-estate") return getExamQuestion(subject as ExamSubject, year, no) ?? undefined;
  const track = site === "public-service" ? getPublicServiceSubject(subject) : TRACK_LOADERS[site]?.get(subject);
  return track?.exams.find(exam => exam.year === year && exam.sourceCode === source && exam.questionNo === no);
}

/** Project the same web question content used by the examination page, without its answer. */
export function getPocketOriginals(paths: string[]): Record<string, PocketOriginal> {
  return Object.fromEntries([...new Set(paths)].flatMap(path => {
    const location = pcQuestionLocation(path);
    const exam = location && lookupExplanationExam(location);
    const normalized = exam && normalizeChoices(exam);
    if (!exam?.stem || !normalized) return [];
    return [[path, {
      questionNo: exam.questionNo,
      stem: exam.stem,
      choices: normalized.choices,
      presentation: buildPresentation(exam, normalized.hasCombos),
    }]];
  }));
}

export function getGlossaryExam(path: string) {
  const location = pcQuestionLocation(path);
  const exam = location && lookupExplanationExam(location);
  const normalized = exam && normalizeChoices(exam);
  if (!exam?.stem || !normalized) return null;
  return {
    questionNo: exam.questionNo,
    stem: exam.stem,
    correctKeys: normalized.correctKeys,
    choices: normalized.choices,
    presentation: buildPresentation(exam, normalized.hasCombos),
  };
}

async function questionGlossary(location: PcQuestionLocation) {
  const exam = lookupExplanationExam(location);
  if (!exam) return null;
  const id = exam.id ?? `real-estate/${location.subject}/${location.year}/${location.no}`;
  const scope = scopeFromPathname(location.site === "real-estate" ? "/exam" : "/" + location.site);
  const items = (exam.items ?? []).map(item => ({ ...item, text: item.text ?? "" }));
  const entries = await examGlossaryTerms(scope, id, items, exam.vocab);
  const definition = (entry: ChoiceGlossary, term: string) =>
    Promise.resolve((entry.terms[0] === term ? entry.firstDefinition : null)
      || exam.vocab?.find(item => item.term === term)?.meaning
      || findExamGlossaryDefinition(scope, term));
  return { entries, definition };
}

export async function getQuestionGlossary(location: PcQuestionLocation, key: string, term: string) {
  const glossary = await questionGlossary(location);
  const entry = glossary?.entries[key];
  return entry?.terms.includes(term) && glossary ? { definition: await glossary.definition(entry, term) } : null;
}

export async function getQuestionGlossaryDefinitions(location: PcQuestionLocation) {
  const glossary = await questionGlossary(location);
  if (!glossary) return {};
  return Object.fromEntries(await Promise.all(Object.entries(glossary.entries).map(async ([key, entry]) => [
    key,
    Object.fromEntries(await Promise.all(entry.terms.map(async term => [term, await glossary.definition(entry, term)]))),
  ])));
}

/** Reads the same question and citation metadata as the linked exam detail page. */
export async function getDailyExplanation(slug: string, daily: DailyQuestion): Promise<DailyReviewExplanation | null> {
  const questionNo = Number(daily.href.split("/").at(-1));
  const [, , , , , encodedSource] = daily.href.split("/");
  const source = encodedSource ? decodeURIComponent(encodedSource) : undefined;
  const exam = lookupExplanationExam({ site: slug, subject: daily.subjectId, year: daily.year, source, no: questionNo });
  if (!exam) return null;

  const examId = exam.id ?? `real-estate/${daily.subjectId}/${daily.year}/${questionNo}`;
  const verified = slug === "housing" ? housingExplanationSources(examId) : {};
  const items = (exam.items ?? []).map((item) => ({
    ...item,
    text: item.text ?? "",
    sources: [...(item.sources ?? []), ...(verified[item.key] ?? [])],
  }));
  const scope = scopeFromPathname(daily.href);
  // 재활용하는 PC Pro 데이터는 문항별 조각으로 읽는다. 매일 10문제에는
  // 용어 이름만 내려 보내고, 용어의 정의는 기존 권한 확인 경로에서 가져온다.
  const glossaryOffers = pcQuestionOffers(daily.href);
  const [glossaryByChoice, traps] = await Promise.all([
    scope === "semusa"
      ? readPcGlossaryLabels(daily.href).then(labels =>
          Object.fromEntries(Object.entries(labels).map(([key, terms]) => [key, { terms }])))
      : examGlossaryTerms(scope, examId, items, exam.vocab),
    scope === "semusa" && glossaryOffers[0]
      ? readPcQuestionTraps(glossaryOffers[0].id, daily.href)
      : [],
  ]);
  const correctionById = new Map(traps.map(trap => [trap.id, trap]));
  const question: SeoExplanationQuestion = {
    id: exam.id ?? `${daily.subjectId}-${daily.year}-${questionNo}`,
    year: exam.year,
    questionNo,
    stem: exam.stem,
    round: daily.round,
    sourceCode: exam.sourceCode,
    category: exam.category,
    correctChoice: exam.correctChoice,
    correctChoices: exam.correctChoices,
    examDate: exam.examDate,
    lawVersions: exam.lawVersions,
    explanationSummary: exam.explanationSummary,
    items: traps.length ? items.map((item) => {
      const correction = correctionById.get(`${examId}::${item.key}`);
      if (item.answer !== "X" || !correction?.wrong || item.text.split(correction.wrong).length !== 2) return item;
      return { ...item, correction: { wrong: correction.wrong, right: correction.right } };
    }) : items,
    comboChoices: toExamOxCombos(exam.comboChoices, Number(exam.correctChoice)),
  };
  return { question, glossaryOffers, glossaryByChoice: glossaryOffers.length
    ? Object.fromEntries(Object.entries(glossaryByChoice).map(([key, entry]) => [key, { terms: entry.terms }]))
    : glossaryByChoice };
}

function buildRealEstate(): DailyQuestion[] {
  const labels = new Map(
    EXAM_SUBJECTS.map((subject) => [subject.value, subject.label]),
  );
  return EXAM_SUBJECTS.flatMap((subject) =>
    getExamQuestionsForSubject(subject.value).flatMap((question) =>
      fromRealEstate(question, labels.get(subject.value) ?? subject.value),
    ),
  );
}

function fromRealEstate(
  question: ExamQuestion,
  subjectLabel: string,
): DailyQuestion[] {
  const built = normalizeChoices(question);
  const stem = question.stem?.trim();
  if (!built || !stem) return [];
  const href = `/exam/${question.subject}/${question.year}/${question.questionNo}`;
  return [
    {
      id: `real-estate:${question.subject}:${question.year}:${question.round}:${question.questionNo}`,
      subjectId: question.subject,
      stem,
      presentation: buildPresentation(question, built.hasCombos),
      choices: built.choices,
      correctKeys: built.correctKeys,
      href,
      roundHref: `/exam/${question.subject}/${question.year}`,
      sourceLabel: `${question.year}년 ${question.round}회 ${subjectLabel} ${question.questionNo}번`,
      explanation: explainExam(question),
      lawChangeNote: extractLawChangeNote(explainExam(question)),
      examDate: question.examDate,
      lawVersions: question.lawVersions,
      year: question.year,
      round: question.round,
      category: question.category || "미분류",
      subcategory: question.subcategory || question.category || "미분류",
    },
  ];
}

function roundFromSource(sourceCode: string | undefined, round?: number) {
  if (typeof round === "number" && Number.isFinite(round)) return round;
  if (!sourceCode) return undefined;
  const matched = sourceCode.match(/(\d+)\s*회/);
  if (!matched) return undefined;
  const value = Number(matched[1]);
  return Number.isFinite(value) ? value : undefined;
}

function fromTrackExam(
  slug: string,
  trackId: string,
  subjectId: string,
  exam: LooseExam,
): DailyQuestion[] {
  if (exam.kind === "subjective") return [];
  const stem = exam.stem?.trim();
  const built = normalizeChoices(exam);
  if (!stem || !built || !exam.sourceCode) return [];
  const paper = slug === "public-service" && exam.id ? getPublicServiceOriginalPaper(exam.id) : undefined;
  const presentation = buildPresentation(exam, built.hasCombos);
  const material = originalPromptMaterial(paper);
  if (material) presentation.material = material;
  if (slug === "mullyu") presentation.material = mullyuPaper(exam.id) ?? presentation.material;
  if (material || presentation.material?.pdf) presentation.original = readingSource(exam.id, presentation.material);
  if (paper?.rows?.length) presentation.choiceHeaders = [];
  if (paper?.header) presentation.originalChoiceHeader = paper.header;
  const choices = paper?.rows?.length
    ? built.choices.map((choice) => ({ ...choice, originalImage: paper.rows?.[Number(choice.key) - 1] }))
    : built.choices;
  const source = encodeURIComponent(exam.sourceCode);
  const base = `/${slug}/exam/${subjectId}/${exam.year}/${source}`;
  return [
    {
      id: `${slug}:${subjectId}:${exam.year}:${exam.sourceCode}:${exam.questionNo}`,
      subjectId,
      stem,
      presentation,
      choices,
      correctKeys: built.correctKeys,
      href: `${base}/${exam.questionNo}`,
      roundHref: base,
      sourceLabel: formatExamRefLabel(
        trackId,
        exam.year,
        exam.sourceCode,
        exam.questionNo,
      ),
      explanation: explainExam(exam),
      lawChangeNote: extractLawChangeNote(explainExam(exam)),
      ...(exam.translation ? { translation: exam.translation } : {}),
      ...(exam.vocab?.length ? { vocab: exam.vocab } : {}),
      examDate: exam.examDate,
      lawVersions: exam.lawVersions,
      year: exam.year,
      round: roundFromSource(exam.sourceCode, exam.round),
      category: exam.category || "미분류",
      subcategory: exam.subcategory || exam.category || "미분류",
    },
  ];
}

/**
 * 강조 기호(*)만 걷고 해설 속 `$…$` 수식은 남긴다 — 웹 매일 10문제는 DailyExplanationText(CitedText)가 수식을 그린다.
 * 앱으로 보내는 /api/daily/app 은 보내기 직전에 평문(stripMath)으로 바꾼다(스토어의 옛 앱은 `$` 를 그리지 못한다).
 */
function keepMathStudyText(text: string): string {
  return text.replace(/\*+/g, "");
}

function explainExam(exam: LooseExam): string {
  // 「①·정답 ㄱ, ㄴ이 옳으므로 정답은 ①이다.」 — 앞의 「①·정답」은 정답 칸 표식이라 해설 글에선 뗀다.
  const summary = exam.explanationSummary
    ? keepMathStudyText(exam.explanationSummary).trim().replace(/^[①-⑩]\s*·\s*정답\s*/, "")
    : "";
  const numericCorrect =
    typeof exam.correctChoice === "number"
      ? exam.correctChoice
      : Number(exam.correctChoice);
  const combos = toExamOxCombos(
    exam.comboChoices,
    Number.isFinite(numericCorrect) ? numericCorrect : undefined,
  );
  const comboNotes =
    combos.length >= 2
      ? combos.flatMap((combo) => {
          const text = combo.explanation
            ? keepMathStudyText(combo.explanation).trim()
            : "";
          return text ? [`${combo.label} ${text}`] : [];
        })
      : [];
  // 보기형(ㄱ·ㄴ·ㄷ…)은 해설이 조합 선지가 아니라 보기마다 붙어 있다. 예전엔 조합 선지가 있으면 보기
  // 해설을 통째로 버려 공인중개사 보기형 383문항 중 353문항이 한 줄 요약만 남았다(2026-10-21).
  // 보기 줄엔 참·거짓을 「(옳음)」「(틀림)」으로 붙여 화면이 표식으로 그린다(DailyExplanationText).
  const isStatementSet = combos.length >= 2;
  const itemNotes = (exam.items ?? []).flatMap((item) => {
    const text = item.explanation
      ? keepMathStudyText(item.explanation).trim()
      : "";
    if (!text) return [];
    const label = item.label?.trim() || String(item.key);
    const verdict =
      isStatementSet && item.answer === "O"
        ? " (옳음)"
        : isStatementSet && item.answer === "X"
          ? " (틀림)"
          : "";
    return [`${label}${verdict} ${text}`];
  });
  const notes = comboNotes.length ? comboNotes : itemNotes;
  return [summary, ...notes].filter(Boolean).join("\n\n");
}

function extractLawChangeNote(explanation: string): string | null {
  const notes = explanation
    .split(/\n\n+/)
    .flatMap((paragraph) => {
      const mark = paragraph.search(CURRENT_NOTE);
      return mark >= 0 ? [paragraph.slice(mark).trim()] : [];
    });
  return notes.length ? [...new Set(notes)].join("\n") : null;
}

/** 글 앞 공백을 잘라 낸 만큼 밑줄 자리를 당긴다 — 선지 글은 trim 해서 싣는다 */
function trimmedUnderlines(
  text: string,
  underlines: [number, number][] | undefined,
): { underlines?: [number, number][] } {
  if (!underlines?.length) return {};
  const lead = text.length - text.trimStart().length;
  return { underlines: underlines.map(([start, end]) => [start - lead, end - lead] as [number, number]) };
}

function buildPresentation(
  exam: LooseExam,
  hasCombos: boolean,
): DailyQuestionPresentation {
  const promptItems =
    hasCombos && !itemsRepeatComboChoices(exam.items, exam.comboChoices)
      ? (exam.items ?? []).flatMap((item) => {
          const text = item.text?.trim() ?? "";
          if (!text && !item.image) return [];
          return [
            {
              key: String(item.key),
              label: item.label?.trim() || String(item.key),
              text,
              image: item.image,
              translation: item.translation,
            },
          ];
        })
      : [];

  const realtor = !exam.id && exam.subject ? getRealestateOriginalMaterial({subject: exam.subject as ExamSubject, year: exam.year, questionNo: exam.questionNo}) : undefined;
  const realtorPicture = realtor?.figure && !realtor.choiceImages ? { ...realtor.figure, originalPaper: false, displayWidth: realtor.figure.width } : undefined;
  return {
    original: realtorPicture ? { pictures: [realtorPicture] } : readingSource(exam.id ?? (exam.subject + "-" + exam.year + "-q" + exam.questionNo), exam.material),
    promptItems,
    notice: exam.notice,
    passage: exam.passage,
    passageText: exam.passageText,
    material: exam.material,
    table: exam.table,
    tAccounts: exam.tAccounts,
    stemTail: exam.stemTail,
    leadEntries: exam.leadEntries ?? [],
    referenceEntries: exam.referenceEntries ?? [],
    choiceHeaders: exam.choiceHeaders ?? exam.tableHeader ?? [],
    underlines: exam.underlines,
    keepStemLines: exam.keepStemLines,
  };
}

function normalizeChoices(exam: LooseExam): {
  choices: DailyChoice[];
  correctKeys: string[];
  hasCombos: boolean;
} | null {
  const numericCorrect =
    typeof exam.correctChoice === "number"
      ? exam.correctChoice
      : Number(exam.correctChoice);
  const combos = toExamOxCombos(
    exam.comboChoices,
    Number.isFinite(numericCorrect) ? numericCorrect : undefined,
  );
  if (combos.length >= 2) {
    const choices = combos.map((combo) => ({
      key: String(combo.no),
      label: combo.label,
      text: combo.text,
    }));
    const marked = combos
      .filter((combo) => combo.isCorrect)
      .map((combo) => String(combo.no));
    const listed = (exam.correctChoices ?? []).map(String);
    const preferred = listed.length ? listed : marked;
    const correctKeys = preferred.filter((key) =>
      choices.some((choice) => choice.key === key),
    );
    if (!correctKeys.length) return null;
    return { choices, correctKeys, hasCombos: true };
  }

  const items = (exam.items ?? []).filter((item) => item.text?.trim());
  if (items.length < 2) return null;
  const choices = items.map((item) => ({
    key: String(item.key),
    label: item.label?.trim() || String(item.key),
    text: item.text!.trim(),
    image: item.image,
    translation: item.translation,
    ...trimmedUnderlines(item.text!, item.underlines),
  }));
  const listed = exam.correctChoices?.length
    ? exam.correctChoices.map(String)
    : exam.correctChoice == null || exam.correctChoice === ""
      ? []
      : [String(exam.correctChoice)];
  const correctKeys = listed.filter((key) =>
    choices.some((choice) => choice.key === key),
  );
  if (!correctKeys.length) return null;
  return { choices, correctKeys, hasCombos: false };
}
