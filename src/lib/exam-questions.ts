import civillaw from "@/data/exam-questions/civillaw.json";
import realestate from "@/data/exam-questions/realestate.json";
import brokerLaw from "@/data/exam-questions/broker-law.json";
import registryLaw from "@/data/exam-questions/registry-law.json";
import realestateTax from "@/data/exam-questions/realestate-tax.json";
import realestatePublicLaw from "@/data/exam-questions/realestate-public-law.json";
import type { ArchiveSubject } from "@/lib/constants";

export type ExamSubject = Exclude<ArchiveSubject, "all" | "other">;

export interface ExamQuestionItem {
  key: string;
  label: string;
  text: string;
  answer: "O" | "X";
  explanation: string;
  /** 해설 기록의 마지막 버전 — 고친 적이 있을 때만(scripts/sync-explanation-history.mjs) */
  explanationVersion?: number;
}

export interface ExamReferenceEntry {
  label: string;
  text: string;
}

export interface ExamComboChoice {
  no: number;
  label: string;
  text: string;
  isCorrect: boolean;
  explanation?: string;
  explanationVersion?: number;
  left?: string;
  right?: string;
  middle?: string;
}

export interface ExamQuestionTable {
  caption?: string;
  lead?: string;
  headers?: string[];
  rows: string[][];
  notes?: string[];
}

export interface ExamQuestion {
  subject: ExamSubject;
  year: number;
  round: number;
  questionNo: number;
  stem: string;
  category: string;
  subcategory: string;
  questionType: "correct" | "wrong" | "composite";
  correctChoice: string;
  /** 복수정답·전항정답 — 확정답안이 정답으로 인정한 번호 전부 */
  correctChoices?: number[];
  examDate?: string;
  lawVersions?: Record<string, string>;
  items: ExamQuestionItem[];
  /** 문제 도입부 아래에 제시된 A·B·C 등의 분류 항목 */
  leadEntries?: ExamReferenceEntry[];
  /** 지문 뒤에 독립된 <보기> 상자로 제시된 가·나·다·라 등 대응 항목 */
  referenceEntries?: ExamReferenceEntry[];
  comboChoices: ExamComboChoice[];
  free: boolean;
  /** 문항 전체 해설 요약(계산·근거). SEO·상세에 보기별 해설과 함께 노출 */
  explanationSummary?: string;
  compositeLayout?: "table" | "statements";
  tableHeader?: string[];
  /** 원문 부표·자료 표 (허프모형 면적·거리 등) */
  table?: ExamQuestionTable;
}

/** ㄱ·ㄴ·ㄷ 보기 + ①②③ 조합 선지 형태의 조합형 문항 */
export function isStatementCompositeQuestion(question: Pick<ExamQuestion, "questionType" | "comboChoices">): boolean {
  return question.questionType === "composite" && question.comboChoices.length > 0;
}

const QUESTIONS_BY_SUBJECT: Record<ExamSubject, ExamQuestion[]> = {
  civillaw: civillaw as ExamQuestion[],
  realestate: realestate as ExamQuestion[],
  "broker-law": brokerLaw as ExamQuestion[],
  "registry-law": registryLaw as ExamQuestion[],
  "realestate-tax": realestateTax as ExamQuestion[],
  "realestate-public-law": realestatePublicLaw as ExamQuestion[],
};

export function getExamQuestionsForSubject(subject: ExamSubject): ExamQuestion[] {
  return QUESTIONS_BY_SUBJECT[subject] ?? [];
}

export function getExamYears(subject: ExamSubject): number[] {
  const years = new Set(getExamQuestionsForSubject(subject).map((q) => q.year));
  return [...years].sort((a, b) => b - a);
}

export function getExamQuestionsForYear(subject: ExamSubject, year: number): ExamQuestion[] {
  return getExamQuestionsForSubject(subject)
    .filter((q) => q.year === year)
    .sort((a, b) => a.questionNo - b.questionNo);
}

export function getExamQuestion(
  subject: ExamSubject,
  year: number,
  questionNo: number
): ExamQuestion | undefined {
  return getExamQuestionsForSubject(subject).find(
    (q) => q.year === year && q.questionNo === questionNo
  );
}

export function getAllExamParams(): { subject: ExamSubject; year: string; no: string }[] {
  return (Object.keys(QUESTIONS_BY_SUBJECT) as ExamSubject[]).flatMap((subject) =>
    getExamQuestionsForSubject(subject).map((q) => ({
      subject,
      year: String(q.year),
      no: String(q.questionNo),
    }))
  );
}

export function getExamYearParams(): { subject: ExamSubject; year: string }[] {
  return (Object.keys(QUESTIONS_BY_SUBJECT) as ExamSubject[]).flatMap((subject) =>
    getExamYears(subject).map((year) => ({ subject, year: String(year) }))
  );
}

export function getCategoriesForSubject(subject: ExamSubject): string[] {
  const categories = new Set(
    getExamQuestionsForSubject(subject)
      .map((q) => q.category)
      .filter((c) => c && c !== "미분류")
  );
  return [...categories].sort((a, b) => a.localeCompare(b, "ko"));
}

export function filterExamQuestions(
  subject: ExamSubject,
  options: { years?: number[]; categories?: string[] }
): ExamQuestion[] {
  return getExamQuestionsForSubject(subject).filter((q) => {
    if (options.years?.length && !options.years.includes(q.year)) return false;
    if (options.categories?.length && !options.categories.includes(q.category)) return false;
    return true;
  });
}

export function shuffleQuestions<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
