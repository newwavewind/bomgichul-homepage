import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDailyPool } from "@/lib/daily-challenge/pool";
import { DailyQuestionBody } from "./DailyQuestionBody";

vi.mock("server-only", () => ({}));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

describe("매일 10문제의 원문과 글자 전환", () => {
  it.each([
    ["haengjeongsa:haengjeongbeop:2025:제13회:26", "행정기본법상", "행정청은 행정작용"],
    ["haengjeongsa:haengjeongbeop:2024:제12회:43", "취소소송", "소의 대상 제소기간 기산일"],
    ["real-estate:broker-law:2016:27:22", "포상금의 최대", "부정한 방법으로"],
    ["real-estate:realestate:2026:37:19", "", "분양아파트"],
    ["nomusa:gyeongje:2018:제27회:110", "", "우유의 수요곡선"],
  ])("%s에서 그림이 포함한 내용만 숨기고 글자 전환을 제공한다", (id, visible, hidden) => {
    const q = getDailyPool(id.split(":")[0]).find(row => row.id === id)!;
    const html = renderToStaticMarkup(React.createElement(DailyQuestionBody, {
      stem: q.stem, presentation: q.presentation, subjectId: q.subjectId, questionNo: 1,
    }));
    expect(q.stem).toContain(hidden);
    expect(html).toContain('data-presentation="paper"');
    expect(html).toContain("글자로 보기");
    if (visible) expect(html).toContain(visible);
    expect(html).not.toContain(hidden);
  });
});

it("세무사 2020년 33번의 부문공통원가는 네 부문을 합친 한 칸에 표시한다", () => {
  const q = getDailyPool("semusa").find(row => row.id === "semusa:hoegyegaeron:2020:제57회:33")!;
  const show = (presentation: typeof q.presentation) => renderToStaticMarkup(React.createElement(DailyQuestionBody, {
    stem: q.stem, presentation, subjectId: q.subjectId, questionNo: 33,
  }));
  const paper = show(q.presentation);
  expect(paper).toContain("글자로 보기");
  expect(paper).not.toContain("<table");
  const letters = show({...q.presentation, original: undefined, material: undefined});
  expect(letters).toMatch(/rowSpan="2"/i);
  expect(letters).toMatch(/colSpan="4"[^>]*>￦200,000/i);
  expect(letters).not.toMatch(/전 부문 합계|구분/);
});
