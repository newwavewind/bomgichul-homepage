import { describe, expect, it } from "vitest";
import { buildSearchRows, fromSearchIndexFile, normalizeSearchText, searchAllQuestions, searchRows, searchTokens, toSearchIndexFile } from "./global-search";

describe("통합 검색(12-10 검수)", () => {
  it("띄어쓰기로 낱말을 나눈다(「감정평가사 민법」은 두 낱말)", () => {
    expect(searchTokens("감정평가사 민법")).toEqual(["감정평가사", "민법"]);
    expect(searchTokens("민법 25년 49번")).toEqual(["민법", "2025년", "49번"]);
    expect(normalizeSearchText("감정평가사 · 민법")).toBe("감정평가사민법");
  });

  it("시험 이름 + 과목 두 낱말 검색이 그 시험 문항을 찾는다", () => {
    const gamjeong = searchAllQuestions("감정평가사 민법");
    expect(gamjeong.length).toBeGreaterThan(0);
    expect(gamjeong.every(row => row.eyebrow.startsWith("감정평가사 · 민법"))).toBe(true);
    const admin = searchAllQuestions("공무원 행정법");
    expect(admin.length).toBeGreaterThan(0);
    expect(admin.some(row => row.eyebrow.startsWith("공무원 · 행정법"))).toBe(true);
  });

  it("동점 결과는 시험별로 돌아가며 섞는다(근로기준법·법인세에 노무사·세무사도 나온다)", () => {
    const labor = searchAllQuestions("근로기준법");
    expect(new Set(labor.map(row => row.eyebrow.split(" · ")[0])).size).toBeGreaterThan(1);
    expect(labor.some(row => row.eyebrow.startsWith("공인노무사"))).toBe(true);
    const tax = searchAllQuestions("법인세");
    expect(tax.some(row => row.eyebrow.startsWith("세무사"))).toBe(true);
  });

  it("한국사 선지 낱말도 찾는다", () => {
    for (const word of ["명도전", "벽란도", "고조선"]) {
      expect(searchAllQuestions(word).some(row => row.eyebrow.startsWith("한국사능력검정시험")), word).toBe(true);
    }
  });

  it("문항 번호 검색은 그 문항이 맨 위", () => {
    const [first] = searchAllQuestions("민법 25년 49번");
    expect(first?.title).toContain("2025년");
    expect(first?.title).toContain("49번");
  });

  it("색인 파일로 옮겨도 결과가 같다(주소는 인코딩해 낸다)", () => {
    const rows = buildSearchRows();
    const fromFile = fromSearchIndexFile(JSON.parse(JSON.stringify(toSearchIndexFile(rows))));
    for (const query of ["감정평가사 민법", "근로기준법", "벽란도", "행정법 2026년 국가직 7번"]) {
      expect(searchRows(fromFile, query).map(row => row.href)).toEqual(searchRows(rows, query).map(row => row.href));
    }
    const hit = searchRows(fromFile, "공무원 행정법")[0];
    expect(hit.href).toMatch(/^\/[\x21-\x7e]+$/);
  });
});

describe("global question search", () => {
  it("understands a two digit year and question number", () => {
    const results = searchAllQuestions("민법 25년 49번");
    expect(results.some((item) => item.title.includes("2025년") && item.title.includes("49번"))).toBe(true);
  });
});
