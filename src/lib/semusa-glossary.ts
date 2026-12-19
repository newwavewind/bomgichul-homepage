import "server-only";

import type { ChoiceGlossary } from "@/lib/exam-glossary";

type SubjectExplanation = {
  terms: Record<string, { term: string; def: string }[]>;
  fixes: Record<string, string[]>;
};

const loadBySubject: Record<string, () => Promise<{ default: SubjectExplanation }>> = {
  재정학: () => import("@/data/semusa/glossary/jaejeonghak.json"),
  세법학개론: () => import("@/data/semusa/glossary/sebeopgaeron.json"),
  회계학개론: () => import("@/data/semusa/glossary/hoegyegaeron.json"),
  상법: () => import("@/data/semusa/glossary/sangbeop.json"),
  민법: () => import("@/data/semusa/glossary/minbeop.json"),
  행정소송법: () => import("@/data/semusa/glossary/haengjeongsosong.json"),
};

function loadSemusaExplanation(examId: string) {
  return loadBySubject[examId.split("-")[0]]?.();
}

export async function semusaGlossaryTerms(examId: string, choices: { key: string }[]): Promise<Record<string, ChoiceGlossary>> {
  const byChoice = (await loadSemusaExplanation(examId))?.default.terms;
  if (!byChoice) return {};
  const glossary: Record<string, ChoiceGlossary> = {};
  for (const { key } of choices) {
    const entries = byChoice[`${examId}|${key}`];
    if (!entries?.length) continue;
    const definitions = Object.fromEntries(entries.map(({ term, def }) => [term, def]));
    glossary[key] = { terms: Object.keys(definitions), definitions };
  }
  return glossary;
}

export async function semusaChoiceFixes(examId: string, items: { key: string; answer?: string; text: string }[]) {
  const fixes = (await loadSemusaExplanation(examId))?.default.fixes;
  const corrections: Record<string, { wrong: string; right: string }> = {};
  for (const { key, answer, text } of items) {
    const pair = fixes?.[`${examId}::${key}`];
    if (answer !== "X" || pair?.length !== 2) continue;
    const [wrong, right] = pair;
    const parts = text.split(wrong);
    if (wrong && parts.length === 2 && /[\p{L}\p{N}]/u.test(parts.join(""))) {
      corrections[key] = { wrong, right };
    }
  }
  return corrections;
}
