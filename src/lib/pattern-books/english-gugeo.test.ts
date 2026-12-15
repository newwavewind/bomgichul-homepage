import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { patternBookContents, patternSectionForViewer } from "./content";
import { isPatternBookSupplement, patternRuleStars } from "./reading";
import type { PatternBook } from "./types";

vi.mock("server-only", () => ({}));

const read = (name: string): PatternBook => JSON.parse(gunzipSync(readFileSync(
  new URL(`../../../data/pattern-books/${name}.json.gz`, import.meta.url),
)).toString("utf8"));

/** 공무원 영어·국어 앱 패턴 기본서(12-15 홈페이지에 실음) */
describe.each([
  { name: "english--english", firstVolume: "reading-main", volumes: 8, patterns: 161 },
  { name: "gugeo--gugeo", firstVolume: "grammar", volumes: 6, patterns: 149 },
])("$name", ({ name, firstVolume, volumes, patterns }) => {
  const book = read(name);

  it("편 차례가 앱과 같고 제1편만 무료로 열린다", () => {
    expect(book.volumes).toHaveLength(volumes);
    expect(book.volumes[0].id).toBe(firstVolume);
    const contents = patternBookContents(book, false);
    expect(contents.patternCount).toBe(patterns);
    for (const [index, volume] of contents.volumes.entries()) {
      for (const section of volume.sections) expect(section.locked).toBe(index > 0);
    }
    const free = book.volumes[0].sections[0];
    expect(patternSectionForViewer(book, free.id, false)?.section?.rules.length).toBeGreaterThan(0);
    const paid = book.volumes[1].sections[0];
    expect(patternSectionForViewer(book, paid.id, false)).toEqual({ title: paid.title, section: undefined });
    expect(patternSectionForViewer(book, paid.id, true)?.section?.id).toBe(paid.id);
  });

  it("잠긴 기출은 무료 절에서도 본문을 보내지 않는다", () => {
    const section = book.volumes[0].sections.find(entry => entry.rules.some(rule => rule.references?.some(ref => ref.proOnly)))!;
    const shown = patternSectionForViewer(book, section.id, false)!.section!;
    for (const reference of shown.rules.flatMap(rule => rule.references ?? []).filter(ref => ref.proOnly)) {
      expect(reference).not.toHaveProperty("stem");
      expect(reference).not.toHaveProperty("explanation");
    }
  });

  it("기출 링크는 그 시험 문항 화면으로 간다", () => {
    const references = book.volumes.flatMap(volume => volume.sections.flatMap(section => section.rules.flatMap(rule => rule.references ?? [])));
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(reference.href).toMatch(new RegExp(`^/${book.site}/exam/[a-z0-9]+/20\\d\\d/%EA%B5%AD%EA%B0%80%EC%A7%81|^/${book.site}/exam/[a-z0-9]+/20\\d\\d/%EC%A7%80%EB%B0%A9%EC%A7%81`, "u"));
  });
});

describe("공무원 영어 별·부록", () => {
  const book = read("english--english");
  const rules = book.volumes.flatMap(volume => volume.sections.flatMap(section => section.rules));

  it("별은 앱처럼 문항 수 6+ ★★★, 3~5 ★★, 1~2 ★", () => {
    const count = (stars: number) => rules.filter(rule => patternRuleStars(rule) === stars).length;
    expect([count(3), count(2), count(1)]).toEqual([62, 60, 39]);
    expect(patternBookContents(book, true).threeStarCount).toBe(62);
  });

  it("Reading Skills 북은 마지막 편의 정리 쪽이다", () => {
    const appendix = book.volumes.at(-1)!;
    expect(appendix.id).toBe("reading-skills");
    expect(appendix.sections).toHaveLength(12);
    for (const section of appendix.sections) expect(isPatternBookSupplement(section.id)).toBe(true);
  });
});
