import { findTrackConceptsForExamQuestion, type TrackMatchSource } from "./concept-matches";
import type { ExamTrackSubjectContent } from "./types";

/**
 * 그 과목에 기출 올인원 개념이 하나라도 있는가. 없으면 개념 목록 쪽은 notFound()(404)로 둔다.
 *
 * 과목 기출 화면으로 넘기지(redirect) 않는 까닭:
 * - 이 주소는 어디에서도 링크하지 않고 sitemap 에도 없다. 주소를 직접 친 사람에게만 보인다.
 * - 개념은 나중에 실릴 수 있다. 308 은 브라우저가 오래 기억해 개념을 실은 뒤에도 기출 화면으로 갈 수 있다.
 * - 개념 목록 주소가 기출 화면을 대신 내면 검색엔진에는 같은 내용의 주소가 둘이 된다. 404 는 「없음」을 바로 알린다.
 */
export function trackHasConcepts(data: Pick<ExamTrackSubjectContent, "concepts"> | null | undefined): boolean {
  return Boolean(data?.concepts?.length);
}

/**
 * 개념 목록 줄마다 적는 「N문항」.
 *
 * - 저자가 붙인 근거 문항(questionRefs)이 있으면 그 수 그대로(소방 등, 예전 표시와 같다).
 * - 없으면 개념 상세의 「관련 기출」과 같은 규칙(findTrackConceptsForExamQuestion: 개념과 문항의
 *   분류·소분류가 같은 것)으로 이어진 문항 수. 경찰 개념은 questionRefs 가 없어 모두 「0문항」이었다.
 * - 이어진 문항이 없으면 0 — 화면에서는 숫자를 숨긴다(「0문항」을 적지 않는다).
 */
export function trackConceptQuestionCounts(data: TrackMatchSource): Record<string, number> {
  const linked = new Map<string, number>();
  for (const exam of data.exams) {
    for (const concept of findTrackConceptsForExamQuestion(data, exam)) {
      linked.set(concept.slug, (linked.get(concept.slug) ?? 0) + 1);
    }
  }
  return Object.fromEntries(
    data.concepts.map((concept) => [concept.slug, concept.questionRefs?.length || linked.get(concept.slug) || 0]),
  );
}
