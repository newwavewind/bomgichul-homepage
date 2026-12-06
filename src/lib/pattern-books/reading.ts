import type { PatternBookContents, PatternEdition, PatternSectionSummary } from "./types";

export function isPatternBookSupplement(id: string) {
  return id.endsWith("-tables-and-numbers");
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
