import 'server-only';
import { readDataJsonGz, readDataJsonGzOrThrow, readsDataFromR2 } from '@/lib/server-data';
import { getPcStudyCounts } from './study-context';
import type { DailyChoice, DailyQuestionPresentation } from '@/lib/daily-challenge/types';

export type StudySource = { label: string; url?: string };
export type StudyCell = {
  value: string; explanation?: string;
  sources: { type?: string; name?: string; article?: string; number?: string; label?: string; url?: string }[];
  examRefs: [string, string][];
};
export type StudySheet = { id: string; group: string; title: string; columns: { letter: string; label: string }[];
  rows: ({ kind: 'band'; label: string; number: number } | { kind?: 'row'; label: string; number: number; cells: StudyCell[] })[] };
export type CellExam = { id: string; href?: string; year: number; question_no: number; items: {key: string}[] };
export type PocketOriginal = {
  questionNo: number; stem: string; presentation: DailyQuestionPresentation; choices: DailyChoice[];
};
export type PocketQuestion = { id: string; text: string; explanation: string; answer: boolean; source: string; href?: string };
export type StudyChoice = PocketQuestion & { stem: string; mode: 'ox' | 'match' };
export type StudyTrap = { id: string; before: string; after: string; wrong: string; right: string; explanation: string; source: string; href?: string };
export type StudyLaw = { id: string; label: string; type: '조문' | '판례'; lines: string[]; blanks: { line: number; start: number; end: number; answer: string }[];
  date?: string; sourceUrl?: string; citations: number; sources: StudySource[] };
export type PcStudy = { cells: StudySheet[]; cellExams?: CellExam[]; choices: StudyChoice[]; traps: StudyTrap[]; law: StudyLaw[]; ox: PocketQuestion[]; originals?: Record<string, PocketOriginal>; audio: boolean };

export type PcStudyPart = 'cells' | 'cellExams' | 'choices' | 'traps' | 'law' | 'ox' | 'audio' | 'originals';
const ALL_PARTS: PcStudyPart[] = ['cells', 'cellExams', 'choices', 'traps', 'law', 'ox', 'audio', 'originals'];

/**
 * parts 를 주면 Cloudflare 에서는 그 항목만 읽는다(과목 하나가 풀면 17MB 까지라 워커 메모리를 아낀다).
 * 읽지 않은 배열 항목은 빈 배열이다. Vercel(파일 시스템)에서는 예전처럼 통째로 읽는다.
 */
/** Cloudflare R2(data 버킷)에서 PC Pro 학습 부분 파일의 열쇠. */
export function pcStudyPartKey(scope: string, part: PcStudyPart): string {
  return `shards/pc-pro-study/${scope}/${part}.json.gz`;
}

export async function readPcStudy(scope: string, parts: PcStudyPart[] = ALL_PARTS): Promise<PcStudy | null> {
  if (!getPcStudyCounts(scope)) return null;
  if (!readsDataFromR2()) return readDataJsonGzOrThrow<PcStudy>(`pc-pro-study/${scope}.json.gz`);
  const values = await Promise.all(parts.map(async part =>
    // build-data-shards.mjs 가 .r2-shards/pc-pro-study/… 로 쓰고 sync-r2.mjs 가 R2 의 shards/ 아래로 올린다.
    // (12-09 이전 직후 shards/ 를 빠뜨려 모든 부분이 비어 Pro 사용자도 403 을 받았다.)
    [part, await readDataJsonGz<unknown>(pcStudyPartKey(scope, part))] as const));
  const study: PcStudy = { cells: [], choices: [], traps: [], law: [], ox: [], audio: false };
  for (const [part, value] of values) {
    if (value !== null) (study as Record<string, unknown>)[part] = value;
  }
  return study;
}

export type PcNotebook = {
  sources?: StudySource[];
  intro: string;
  points: string[];
  contrast?: { title: string; left: { label: string; body: string }; right: { label: string; body: string } };
  insight?: string;
  pattern?: string;
  pitfall?: string;
  example?: string;
};

export type GlossaryExample = { label: string; href: string; stem: string; choice: string; choiceLabel: string; explanation?: string; answer?: string };
export type GlossaryArticle = { title: string; lines: string[]; date?: string; url: string };
export type GlossaryTerm = {
  term: string; def: string; hanja?: string; point?: string;
  references?: { label: string; url: string }[];
  examples?: (GlossaryExample | null)[];
};
export type GlossaryExam = PocketOriginal & { correctKeys: string[] };
export type GlossaryRelated = { href: string; label: string; first?: GlossaryExam };
export type GlossaryBook = {
  entries: Record<string, Record<string, GlossaryTerm[]>>;
  sources: Record<string, GlossaryArticle | null>;
  related: Record<string, GlossaryRelated[]>;
};
export type PcGlossary = Omit<GlossaryBook, 'entries'> & { terms: Record<string, GlossaryTerm[]> };
