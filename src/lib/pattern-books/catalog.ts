import catalogue from "../../../data/pattern-books/catalog.json";

export type PatternBookEntry = {
  site: string;
  id: string;
  title: string;
  examTitle: string;
  source?: string;
  sectionCount: number;
  sectionIdsByVolume: readonly (readonly string[])[];
};

export const patternBookCatalog: readonly PatternBookEntry[] = catalogue;

export function isFreePatternVolume(volumeIndex: number) {
  return volumeIndex === 0;
}

export function patternBookHref(site?: string, book?: string, section?: string) {
  const segments = [site, book, section].filter((value): value is string => Boolean(value));
  return ["/pattern-books", ...segments.map(encodeURIComponent)].join("/");
}

export function findPatternBook(site: string, id: string) {
  return patternBookCatalog.find(book => book.site === site && book.id === id);
}

export function patternBookSubjectCount(entries: readonly PatternBookEntry[]) {
  return new Set(entries.map(book => `${book.site}:${book.title}`)).size;
}
