import { stripMath } from "@/lib/math-text";

/** 학습 본문은 마크다운 강조 없이 원문을 일반 텍스트로 표시한다. 해설 속 `$…$` 수식은 그대로 둔다(CitedText 가 그린다). */
export function plainStudyText(text: string): string {
  return text.replace(/\*+/g, "");
}

/**
 * 그릴 수 없는 곳(복사·AI 문맥·메타 설명·검색 색인)에 넣을 평문 — 강조 기호를 걷고
 * 해설 속 `$…$` 수식을 「i/((1+i)ⁿ−1)」 같은 한 줄 글로 바꾼다.
 */
export function plainCopyText(text: string): string {
  return stripMath(plainStudyText(text));
}
