import "server-only";
// 홈페이지 흐름·비교 노트 — 모든 장을 목록에 싣고, 무료가 아닌 장은 제목·부제·왜 보나요·기출 수만 보내 누르면 PRO(앱 다운로드) 안내로 간다.
// 무료: 시대마다 기출이 가장 많이 걸린 장 하나.
import { FC_ERA_LABELS, FC_ERA_ORDER, FC_SHEETS, FC_EXAM_TOTAL } from "./data/index.js";
import { getHistorySubject } from "@/lib/history-content";
import type { HistoryLibraryAccess } from "@/lib/history-library-access";

type Sheet = { id: string; kind: string; era: string; title: string; sub?: string; why: string; exams: string[]; cols?: unknown[]; panels?: unknown[]; [k: string]: unknown };
const sheets = FC_SHEETS as Sheet[];

export const FREE_SHEET_IDS = new Set(
  Object.values(
    sheets.reduce<Record<string, Sheet>>((best, s) => {
      if (!best[s.era] || s.exams.length > best[s.era].exams.length) best[s.era] = s;
      return best;
    }, {}),
  ).map(s => s.id),
);

function examLinks() {
  const out: Record<string, string> = {};
  for (const exam of getHistorySubject("simhwa")?.exams ?? []) {
    if (!exam.round) continue;
    out[`한국사심화-${exam.round}-Q${exam.questionNo}`] = `/history/exam/simhwa/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`;
  }
  return out;
}

export function historyFlowPayload(access: HistoryLibraryAccess) {
  const granted = access === "granted";
  const shown = sheets.map(s => (granted || FREE_SHEET_IDS.has(s.id)
    ? s
    : { id: s.id, kind: s.kind, era: s.era, title: s.title, sub: s.sub, why: s.why, exams: s.exams, colCount: s.cols?.length ?? 0, panelCount: s.panels?.length ?? 0, locked: true }));
  const links = examLinks();
  const used = new Set(shown.filter(s => !("locked" in s)).flatMap(s => s.exams));
  return {
    eraLabels: FC_ERA_LABELS,
    eraOrder: FC_ERA_ORDER,
    sheets: shown,
    examTotal: FC_EXAM_TOTAL,
    examLinks: Object.fromEntries([...used].filter(id => links[id]).map(id => [id, links[id]])),
    access: { granted, state: access, total: sheets.length, open: granted ? sheets.length : FREE_SHEET_IDS.size },
  };
}
