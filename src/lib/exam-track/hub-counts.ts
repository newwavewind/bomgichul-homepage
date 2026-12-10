/**
 * 허브 설명글(meta description·구조화 데이터)에 넣는 문항 수·회차 수 — 글에 숫자를 박지 않고
 * 그 시험 manifest 에서 센다. 변환기로 기출을 더하면 설명글도 따라온다(노무사 「1,530문항」이
 * 실제 1,770문항이던 것, 12-10 검수).
 */
type ManifestSubject = { examCount: number; years?: number[]; sources?: string[] };

/** 과목들의 기출 문항 수 합 */
export function manifestExamTotal(subjects: readonly ManifestSubject[]): number {
  return subjects.reduce((sum, subject) => sum + subject.examCount, 0);
}

/** 「1,770」처럼 천 단위 쉼표를 넣은 문항 수 */
export function manifestExamTotalText(subjects: readonly ManifestSubject[]): string {
  return manifestExamTotal(subjects).toLocaleString("ko-KR");
}

/**
 * 연도 × 출처(국가직·지방직 등)로 나뉘는 시험의 회차 수. 과목 하나(국어·영어)에만 쓴다 —
 * 모든 연도에 모든 출처가 있다는 전제라 시험(hub-counts.test.ts)에서 실제 회차 수와 맞춰 본다.
 */
export function manifestSessionCount(subject: ManifestSubject): number {
  return (subject.years?.length ?? 0) * (subject.sources?.length ?? 0);
}

/** 「제65회」… 목록에서 회차 번호 범위. 번호를 못 읽으면 null */
export function roundRange(sources: readonly string[]): { count: number; first: number; last: number } | null {
  const rounds = sources
    .map((source) => /^제(\d+)회$/.exec(source.trim())?.[1])
    .map(Number)
    .filter((round) => Number.isFinite(round) && round > 0);
  if (!rounds.length || rounds.length !== sources.length) return null;
  return { count: rounds.length, first: Math.min(...rounds), last: Math.max(...rounds) };
}
