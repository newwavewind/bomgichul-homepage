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
