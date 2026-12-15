import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import catalogue from "../../../data/pattern-books/catalog.json";
import { patternBookContents, patternSectionForViewer } from "./content";
import type { PatternBook } from "./types";

vi.mock("server-only", () => ({}));

const read = (site: string, id: string) => JSON.parse(gunzipSync(
  readFileSync(new URL(`../../../data/pattern-books/${site}--${id}.json.gz`, import.meta.url)),
).toString("utf8")) as PatternBook;

/** 주택관리사·공인노무사 앱 기본서(12-15 싣기): 편 순서는 앱 목차 그대로, 제1편만 무료 */
const books = {
  housing: { "accounting": "재무회계", "facilities": "건축구조", "civil-law": "민법총칙" },
  nomusa: {
    nodong1: "노동법의 기초와 적용 범위", nodong2: "노동법 총론", minbeop: "민법총칙",
    sahoeboheom: "사회보장기본법", gyeongyeong: "경영학의 기초와 경영전략", gyeongje: "수요·공급",
  },
} as const;

describe("주택관리사·공인노무사 패턴 기본서", () => {
  it("catalog 에 앱 기본서 과목이 모두 있다", () => {
    for (const [site, subjects] of Object.entries(books)) {
      expect(catalogue.filter(book => book.site === site).map(book => book.id).sort()).toEqual(Object.keys(subjects).sort());
    }
  });

  for (const [site, subjects] of Object.entries(books)) {
    for (const [id, firstVolume] of Object.entries(subjects)) {
      it(`${site}/${id}: 제1편(${firstVolume})만 열리고 절·패턴 id 가 겹치지 않는다`, () => {
        const book = read(site, id);
        expect(book.volumes[0].title).toBe(firstVolume);
        const sections = book.volumes.flatMap(volume => volume.sections);
        expect(new Set(sections.map(section => section.id)).size).toBe(sections.length);
        const rules = sections.flatMap(section => section.rules);
        expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
        expect(sections.every(section => section.rules.length > 0)).toBe(true);

        const contents = patternBookContents(book, false);
        expect(contents.volumes.map(volume => volume.sections.every(section => section.locked)))
          .toEqual(book.volumes.map((_, index) => index > 0));
        const free = patternSectionForViewer(book, book.volumes[0].sections[0].id, false)?.section;
        expect(free?.rules.length).toBeGreaterThan(0);
        // 잠긴 기출은 앱처럼 열리지 않는다: 이름·주소만 남는다
        for (const reference of free?.rules.flatMap(rule => rule.references ?? []) ?? []) {
          if (reference.proOnly) expect(reference.stem ?? reference.choices ?? reference.explanation).toBeUndefined();
        }
        if (book.volumes.length > 1) {
          expect(patternSectionForViewer(book, book.volumes[1].sections[0].id, false)?.section).toBeUndefined();
        }
      });
    }
  }
});
