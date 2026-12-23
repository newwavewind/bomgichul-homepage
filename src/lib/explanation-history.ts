/** 해설 기록 — scripts/sync-explanation-history.mjs 가 public/explanation-history/ 에 싣는다 */
export type ExplanationVersion = {
  v: number;
  at: string;
  text: string;
  /** V1 에는 없다 */
  kind?: string;
  reason?: string;
  basis?: string;
  url?: string;
};

const DIR = "/explanation-history";
const files = new Map<string, Promise<unknown>>();

/** 한 번 받은 파일은 다시 받지 않는다. 실패한 것은 지워 두어 다시 시도할 수 있게 한다. */
function load<T>(name: string): Promise<T> {
  let file = files.get(name);
  if (!file) {
    file = fetch(`${DIR}/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`해설 기록을 받지 못했다(${response.status})`);
      return response.json();
    });
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file as Promise<T>;
}

/** 「행정학-2026-지방직-Q2」 → 「행정학」. 기록 파일을 찾는 앞머리(동기화 스크립트의 idPrefix 와 같다). */
export function explanationHistoryPrefix(examId: string): string | undefined {
  return examId.match(/^(.+?)-\d+-/)?.[1];
}

/** 최신 글이 맨 앞. 기록이 없으면 빈 목록. */
export async function loadExplanationHistory(examId: string, itemKey: string): Promise<ExplanationVersion[]> {
  const index = await load<Record<string, string[]>>("index");
  // 「민법」처럼 여러 시험이 같은 앞머리를 쓰면 파일이 둘 이상이다
  for (const name of index[explanationHistoryPrefix(examId) ?? ""] ?? []) {
    const versions = (await load<Record<string, ExplanationVersion[]>>(name))[`${examId}::${itemKey}`];
    if (versions) return [...versions].reverse();
  }
  return [];
}
