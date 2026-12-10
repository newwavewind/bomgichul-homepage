import { EXAM_SUBJECTS } from "@/lib/constants";
import { getExamQuestionsForSubject } from "@/lib/exam-questions";
import { PUBLIC_SERVICE_SUBJECT_IDS, getPublicServiceSubject } from "@/lib/public-service-content";
import { POLICE_SUBJECT_IDS, getPoliceSubject } from "@/lib/police-content";
import { HOUSING_SUBJECT_IDS, getHousingSubject } from "@/lib/housing-content";
import { SOCIAL_WORKER_SUBJECT_IDS, getSocialWorkerSubject } from "@/lib/social-worker-content";
import { HISTORY_SUBJECT_IDS, getHistorySubject } from "@/lib/history-content";
import { ENGLISH_SUBJECT_IDS, getEnglishSubject } from "@/lib/english-content";
import { GUGEO_SUBJECT_IDS, getGugeoSubject } from "@/lib/gugeo-content";
import { HAENGJEONGSA_SUBJECT_IDS, getHaengjeongsaSubject } from "@/lib/haengjeongsa-content";
import { SEMUSA_SUBJECT_IDS, getSemusaSubject } from "@/lib/semusa-content";
import { SANAN_SUBJECT_IDS, getSananSubject } from "@/lib/sanan-content";
import { SONHAE_SUBJECT_IDS, getSonhaeSubject } from "@/lib/sonhae-content";
import { NOMUSA_SUBJECT_IDS, getNomusaSubject } from "@/lib/nomusa-content";
import { GYEONGBI_SUBJECT_IDS, getGyeongbiSubject } from "@/lib/gyeongbi-content";
import { GAMJEONG_SUBJECT_IDS, getGamjeongSubject } from "@/lib/gamjeong-content";
import { MULLYU_SUBJECT_IDS, getMullyuSubject } from "@/lib/mullyu-content";
import { YOUTH_SUBJECT_IDS, getYouthSubject } from "@/lib/youth-content";
import { FIREFIGHTER_SUBJECT_IDS, getFirefighterSubject } from "@/lib/firefighter-content";
import type { ExamTrackSubjectContent } from "@/lib/exam-track/types";
import { isPublicExamVisible } from "@/lib/public-exam-visibility";

export type GlobalSearchResult = { eyebrow: string; title: string; excerpt: string; href: string; score: number };

/**
 * 검색 대상 한 줄. text 는 발문(정규화), extra 는 발문이 짧은 문항의 선지·분류(정규화).
 * 한국사처럼 발문이 「(가) 시대의 …」로 짧고 낱말이 선지에 있는 문항도 찾히게 extra 를 함께 본다(12-10 검수).
 * href 는 풀어 쓴 꼴(색인을 작게), 화면에 낼 때 hrefOf 로 마디를 인코딩한다.
 */
export type SearchRow = { eyebrow: string; title: string; excerpt: string; href: string; text: string; extra: string };

/** 검색 색인 파일(scripts/cloudflare/build-search-index.mjs 가 만든다). 시험·과목 이름(eyebrow)은 목록 번호로 줄여 둔다. */
export type SearchIndexFile = { v: 2; eyebrows: string[]; rows: [number, string, string, string, string, string][] };

/** 결과 화면은 발췌를 두 줄만 보인다. */
const EXCERPT_LENGTH = 110;

function hrefOf(path: string) {
  return path.split("/").map(part => encodeURIComponent(part)).join("/");
}

/** 띄어쓰기·기호를 지우고 소문자로, 「25년」은 「2025년」으로. 비교는 이 꼴끼리 한다. */
export function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .replace(/(^|[^\d])(\d{2})년/g, (_, before, y) => `${before}${Number(y) >= 50 ? "19" : "20"}${y}년`)
    .replace(/[\s·.,:;!?'"“”‘’()[\]{}<>「」『』〈〉《》\-–—_/\\|~*·ㆍ]+/g, "");
}

/**
 * 검색어를 낱말로 나눈다. 띄어쓰기로 먼저 나누고(「감정평가사 민법」→ 감정평가사·민법),
 * 한 낱말 안에서는 글자와 숫자 경계로 나눈다(「25년49번」→ 2025·년·49·번 이 아니라 2025년·49번 꼴로 남게 숫자+단위는 붙인다).
 */
export function searchTokens(query: string): string[] {
  const words = query.trim().split(/\s+/).map(normalizeSearchText).filter(Boolean);
  const tokens = words.flatMap(word => word.match(/\d+(?:년|회|번)?|[^\d]+/g) ?? [word]);
  // 한 글자 낱말(예: 「법」)은 거의 모든 문항에 들어 있어 빼되, 모두 한 글자면 그대로 둔다.
  const meaningful = tokens.filter(token => token.length >= 2 || /\d/.test(token));
  return [...new Set(meaningful.length ? meaningful : tokens)];
}

type RawExam = {
  year: number | string;
  sourceCode?: string;
  questionNo: number | string;
  stem?: string;
  prompt?: string;
  explanationSummary?: string;
  passageText?: string;
  material?: { passageTextIsTranscript?: boolean } | null;
  category?: string;
  subcategory?: string;
  items?: Array<{ text?: string }>;
  choices?: Array<{ text?: string } | string>;
};

function choiceTexts(exam: RawExam): string {
  const list = exam.items ?? exam.choices ?? [];
  return list.map(item => (typeof item === "string" ? item : item?.text ?? "")).join(" ");
}

/**
 * withChoices: 선지·분류도 색인한다. 발문이 「(가) 시대의 생활 모습으로…」처럼 짧고 낱말이 자료·선지에 있는 한국사만 켠다.
 * (모든 시험에 켜면 색인이 9MB 를 넘어 워커 메모리를 많이 쓴다.)
 */
function makeRow(eyebrow: string, title: string, href: string, exam: RawExam, withChoices = false): SearchRow {
  // 지문이 시험지 그림에 담긴 문항은 지문 글로도 찾히게 발문 뒤에 붙인다
  const excerpt = [exam.stem ?? exam.prompt ?? exam.explanationSummary ?? "기출문제와 정답 해설",
    exam.material?.passageTextIsTranscript ? exam.passageText : ""].filter(Boolean).join(" ");
  const text = normalizeSearchText(excerpt);
  return {
    eyebrow,
    title,
    excerpt,
    href,
    text,
    extra: withChoices
      ? normalizeSearchText(`${choiceTexts(exam)} ${exam.category ?? ""} ${exam.subcategory ?? ""}`)
      : "",
  };
}

function trackRows(label: string, base: string, ids: string[], getter: (id: string) => ExamTrackSubjectContent | null, withChoices = false): SearchRow[] {
  return ids.flatMap((id) => {
    const data = getter(id);
    if (!data) return [];
    return data.exams.map((exam) => makeRow(
      `${label} · ${data.subject.label}`,
      `${data.subject.label} ${exam.year}년 ${exam.sourceCode} ${exam.questionNo}번`,
      `${base}/exam/${id}/${exam.year}/${exam.sourceCode}/${exam.questionNo}`,
      exam as unknown as RawExam,
      withChoices,
    ));
  });
}

let cached: SearchRow[] | null = null;
/** 모든 시험 문항(데이터에서 바로). 색인 파일을 만들 때와 로컬(색인 없음)에서 쓴다. */
export function buildSearchRows(): SearchRow[] {
  if (cached) return cached;
  cached = [
    ...EXAM_SUBJECTS.flatMap((subject) => getExamQuestionsForSubject(subject.value).map((question) => makeRow(
      `공인중개사 · ${subject.label}`,
      `${subject.label} ${question.year}년 ${question.questionNo}번`,
      `/exam/${subject.value}/${question.year}/${question.questionNo}`,
      question as unknown as RawExam,
    ))),
    ...PUBLIC_SERVICE_SUBJECT_IDS.flatMap((id) => {
      const data = getPublicServiceSubject(id);
      if (!data) return [];
      return data.exams.map((exam) => makeRow(
        `공무원 · ${data.subject.label}`,
        `${data.subject.label} ${exam.year}년 ${exam.sourceCode} ${exam.questionNo}번`,
        `/public-service/exam/${id}/${exam.year}/${exam.sourceCode}/${exam.questionNo}`,
        exam as unknown as RawExam,
      ));
    }),
    ...trackRows("경찰공무원", "/police", POLICE_SUBJECT_IDS, getPoliceSubject),
    ...trackRows("소방공무원", "/firefighter", FIREFIGHTER_SUBJECT_IDS, getFirefighterSubject),
    ...trackRows("주택관리사", "/housing", HOUSING_SUBJECT_IDS, getHousingSubject),
    ...trackRows("사회복지사 1급", "/social-worker", SOCIAL_WORKER_SUBJECT_IDS, getSocialWorkerSubject),
    ...(isPublicExamVisible("history")
      ? trackRows("한국사능력검정시험", "/history", HISTORY_SUBJECT_IDS, getHistorySubject, true)
      : []),
    ...trackRows("공무원 영어", "/english", ENGLISH_SUBJECT_IDS, getEnglishSubject),
    ...trackRows("공무원 국어", "/gugeo", GUGEO_SUBJECT_IDS, getGugeoSubject),
    ...trackRows("행정사", "/haengjeongsa", HAENGJEONGSA_SUBJECT_IDS, getHaengjeongsaSubject),
    ...trackRows("세무사", "/semusa", SEMUSA_SUBJECT_IDS, getSemusaSubject),
    ...trackRows("산업안전지도사", "/sanan", SANAN_SUBJECT_IDS, getSananSubject),
    ...trackRows("손해평가사", "/sonhae", SONHAE_SUBJECT_IDS, getSonhaeSubject),
    ...trackRows("공인노무사", "/nomusa", NOMUSA_SUBJECT_IDS, getNomusaSubject),
    ...trackRows("경비지도사", "/gyeongbi", GYEONGBI_SUBJECT_IDS, getGyeongbiSubject),
    ...trackRows("감정평가사", "/gamjeong", GAMJEONG_SUBJECT_IDS, getGamjeongSubject),
    ...trackRows("물류관리사", "/mullyu", MULLYU_SUBJECT_IDS, getMullyuSubject),
    ...trackRows("청소년상담사", "/youth", YOUTH_SUBJECT_IDS, getYouthSubject),
  ];
  return cached;
}

/** 색인 파일 꼴로(발췌는 화면에 두 줄만 보이므로 줄여 둔다). */
export function toSearchIndexFile(rows: SearchRow[]): SearchIndexFile {
  const eyebrows: string[] = [];
  const position = new Map<string, number>();
  return {
    v: 2,
    eyebrows,
    rows: rows.map(row => {
      let index = position.get(row.eyebrow);
      if (index === undefined) {
        index = eyebrows.push(row.eyebrow) - 1;
        position.set(row.eyebrow, index);
      }
      const excerpt = row.excerpt.length > EXCERPT_LENGTH ? `${row.excerpt.slice(0, EXCERPT_LENGTH).trim()}…` : row.excerpt;
      return [index, row.title, excerpt, row.href, row.text, row.extra];
    }),
  };
}

export function fromSearchIndexFile(file: SearchIndexFile): SearchRow[] {
  return file.rows.map(([eyebrow, title, excerpt, href, text, extra]) => ({
    eyebrow: file.eyebrows[eyebrow] ?? "", title, excerpt, href, text, extra,
  }));
}

function examOf(row: { eyebrow: string }) {
  return row.eyebrow.split(" · ")[0];
}

/**
 * 점수가 같은 결과끼리는 시험별로 돌아가며 고른다. 동점이 많은 낱말(「근로기준법」 등)에서
 * 데이터 앞쪽 시험(공무원)이 40건을 다 차지하던 것을 막는다(12-10 검수).
 */
function interleaveByExam(sorted: GlobalSearchResult[], limit: number): GlobalSearchResult[] {
  const out: GlobalSearchResult[] = [];
  let start = 0;
  while (start < sorted.length && out.length < limit) {
    let end = start;
    while (end < sorted.length && sorted[end].score === sorted[start].score) end++;
    const byExam = new Map<string, GlobalSearchResult[]>();
    for (const row of sorted.slice(start, end)) {
      const key = examOf(row);
      const list = byExam.get(key);
      if (list) list.push(row); else byExam.set(key, [row]);
    }
    const queues = [...byExam.values()];
    for (let round = 0; out.length < limit && queues.some(queue => queue.length > round); round++) {
      for (const queue of queues) {
        if (round < queue.length && out.length < limit) out.push(queue[round]);
      }
    }
    start = end;
  }
  return out;
}

export function searchRows(rows: SearchRow[], query: string, limit = 40): GlobalSearchResult[] {
  const whole = normalizeSearchText(query);
  if (whole.length < 2) return [];
  const tokens = searchTokens(query);
  if (!tokens.length) return [];
  const scored: GlobalSearchResult[] = [];
  // 시험·과목 이름은 몇십 가지뿐이라 정규화한 꼴을 한 번만 만든다.
  const eyebrowKeys = new Map<string, string>();
  for (const row of rows) {
    let eyebrowKey = eyebrowKeys.get(row.eyebrow);
    if (eyebrowKey === undefined) {
      eyebrowKey = normalizeSearchText(row.eyebrow);
      eyebrowKeys.set(row.eyebrow, eyebrowKey);
    }
    const titleKey = normalizeSearchText(row.title);
    let score = 0;
    let all = true;
    for (const token of tokens) {
      if (eyebrowKey.includes(token) || titleKey.includes(token) || row.text.includes(token)) score += 10;
      else if (row.extra.includes(token)) score += 4;
      else { all = false; break; }
    }
    if (!all) continue;
    score += 30;
    if (titleKey.includes(whole)) score += 20;
    scored.push({ eyebrow: row.eyebrow, title: row.title, excerpt: row.excerpt, href: hrefOf(row.href), score });
  }
  scored.sort((a, b) => b.score - a.score);
  return interleaveByExam(scored, limit);
}

/** 데이터에서 바로 찾는다(시험·로컬용). 운영(Cloudflare)은 searchAllQuestionsFast 를 쓴다. */
export function searchAllQuestions(query: string, limit = 40): GlobalSearchResult[] {
  return searchRows(buildSearchRows(), query, limit);
}
