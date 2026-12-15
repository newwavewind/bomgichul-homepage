import type { PatternBookContents, PatternEdition, PatternRule, PatternSectionSummary } from "./types";

/** 패턴 없는 정리 쪽 — 대비표·숫자 모음, 공무원 영어 부록 「Reading Skills 북」의 장 */
export function isPatternBookSupplement(id: string) {
  return id.endsWith("-tables-and-numbers") || id.startsWith("reading-skills-");
}

/** 별 수(0~3) — 책이 정한 별이 있으면 그것, 없으면 서로 다른 출제 문항 수 */
export function patternRuleStars(rule: Pick<PatternRule, "stars" | "occurrenceCount" | "references">) {
  if (rule.stars != null) return Math.max(0, Math.min(3, rule.stars));
  const count = rule.occurrenceCount ?? new Set(rule.references?.filter(reference => !reference.related)
    .map(reference => reference.id.split("#", 1)[0])).size;
  return Math.min(count, 3);
}

export function isPatternSectionInEdition(section: PatternSectionSummary, edition: PatternEdition, keepEmpty: boolean) {
  if (isPatternBookSupplement(section.id)) return edition === "basic";
  return edition !== "week" || keepEmpty || section.frequentCount > 0;
}

export function patternReadingSpread(book: PatternBookContents, edition: PatternEdition, currentId: string) {
  const pages = book.volumes
    .flatMap((volume, partIndex) => volume.sections.map((summary, sectionIndex) => ({
      summary, partNumber: partIndex + 1, partTitle: volume.title, sectionNumber: sectionIndex + 1,
    })))
    .filter(({ summary }) => summary.id === currentId || isPatternSectionInEdition(summary, edition, book.site === "history"));
  const index = pages.findIndex(({ summary }) => summary.id === currentId);
  if (index < 0) return null;

  return {
    current: pages[index],
    facing: pages.at(index + 1),
    previous: index > 0 ? pages[index - 1] : undefined,
    previousSpread: index > 0 ? pages[Math.max(0, index - 2)] : undefined,
    nextSpread: pages.at(index + 2),
    pageNumber: index + 1,
    pageCount: pages.length,
  };
}

export type PatternReadingSpread = NonNullable<ReturnType<typeof patternReadingSpread>>;
