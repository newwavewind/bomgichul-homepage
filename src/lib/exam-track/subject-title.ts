import { conceptSeoTitle } from "@/lib/seo";
import type { ExamTrackConcept } from "./types";

/**
 * 제목에 시험 이름(트랙 label)과 과목 이름을 이어 붙일 때, 과목 이름이 시험 이름을 이미 담고 있으면
 * 한 번만 나오게 한다(12-10 검수: 「공무원 국어 9급 공무원 국어 기출문제」).
 *
 * - 과목 이름이 시험 이름으로 끝나면 과목 이름만 쓴다: 공무원 국어 + 9급 공무원 국어 → 9급 공무원 국어
 * - 끝 낱말이 같으면 과목 이름 앞부분에 시험 이름을 잇는다: 공무원 영어 + 9급 영어 → 9급 공무원 영어
 * - 그 밖에는 지금처럼 「시험 과목」: 공인노무사 + 민법 → 공인노무사 민법
 */
export function trackSubjectName(trackLabel: string, subjectLabel: string): { name: string; merged: boolean } {
  const track = trackLabel.trim();
  const subject = subjectLabel.trim();
  if (subject === track || subject.endsWith(` ${track}`)) return { name: subject, merged: true };
  const trackWords = track.split(/\s+/);
  const subjectWords = subject.split(/\s+/);
  if (
    trackWords.length > 1 &&
    subjectWords.length > 1 &&
    trackWords[trackWords.length - 1] === subjectWords[subjectWords.length - 1]
  ) {
    return { name: [...subjectWords.slice(0, -1), track].join(" "), merged: true };
  }
  return { name: `${track} ${subject}`, merged: false };
}

/**
 * 회차·문항 제목의 「시험 출처 과목」 부분.
 * 겹치지 않는 시험은 예전 순서 그대로(「세무사 제63회 재정학」), 겹치는 시험은 「국가직 9급 공무원 국어」.
 */
export function trackSessionSubjectName(trackLabel: string, source: string, subjectLabel: string): string {
  const { name, merged } = trackSubjectName(trackLabel, subjectLabel);
  return merged ? `${source} ${name}` : `${trackLabel} ${source} ${subjectLabel}`;
}

/**
 * 개념 상세 제목. 같은 과목 안에 제목이 같은 개념이 또 있으면 장(chapterKo) 이름을 앞에 붙여 구별한다
 * (사회복지법제론 「피해자 보호와 시설」이 가정폭력방지법·성폭력방지법에 하나씩 있다).
 */
export function trackConceptSeoTitle(
  concepts: readonly Pick<ExamTrackConcept, "slug" | "titleKo" | "sectionKo" | "chapterKo">[],
  concept: Pick<ExamTrackConcept, "slug" | "titleKo" | "sectionKo" | "chapterKo">,
): string {
  const base = conceptSeoTitle(concept.titleKo, concept.sectionKo);
  const chapter = concept.chapterKo?.trim();
  if (!chapter || base.includes(chapter)) return base;
  const clash = concepts.some(
    (other) => other.slug !== concept.slug && conceptSeoTitle(other.titleKo, other.sectionKo) === base,
  );
  return clash ? `${chapter} ${base}` : base;
}
