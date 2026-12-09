import "server-only";
import { readDataJsonGzOrThrow } from "./server-data";
import { memoResolved } from "./resolved-memo";
import type { SyntaxPracticeCard, WordDetail, WordRow } from "./english-study-types";

async function readArchive<T>(name: string): Promise<T> {
  return readDataJsonGzOrThrow<T>(`english-study/${name}`);
}

export const getSyntaxPractice = memoResolved(() => readArchive<SyntaxPracticeCard[]>("syntax-practice.json.gz"));

export async function getSyntaxPracticeDay(day: number) {
  const cards = await getSyntaxPractice();
  const base = Math.floor(cards.length / 30);
  const extra = cards.length % 30;
  const start = (day - 1) * base + Math.min(day - 1, extra);
  return cards.slice(start, start + base + Number(day <= extra));
}

export async function findSyntaxPracticeCard(id: string) {
  const cards = await getSyntaxPractice();
  const index = cards.findIndex((card) => card.id === id);
  if (index < 0) return null;
  const base = Math.floor(cards.length / 30);
  const extra = cards.length % 30;
  const cutoff = extra * (base + 1);
  const day = index < cutoff ? Math.floor(index / (base + 1)) + 1 : extra + Math.floor((index - cutoff) / base) + 1;
  return { card: cards[index], day };
}

export const getEnglishWordbook = memoResolved(async () => {
  const words = await readArchive<WordDetail[]>("wordbook.json.gz");
  return {
    details: new Map(words.map((word) => [word.id, word])),
    rows: words.map(({ id, term, kind, level, count, day, meanings }) => ({ id, term, kind, level, count, day, meanings })) as WordRow[],
  };
});
