import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { readingSource, splitReadingStem } from "@/lib/exam-track/reading";
import mapping from "@/lib/exam-track/reading-originals.json";
import { ReadingPrompt } from "./ReadingPrompt";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

describe("원본 지문", () => {
  it("새 원문 그림은 모두 실제 파일과 크기를 갖는다", () => {
    const missing = [];
    for (const id of Object.keys(mapping)) {
      const source = readingSource(id)!;
      for (const item of source.pictures) {
        if (!item.width || !item.height || (item.image.startsWith("/exam/reading/") &&
          !existsSync("public" + item.image))) missing.push(id);
      }
    }
    expect(missing).toEqual([]);
  });
  it("원문과 글자가 동시에 표시되지 않고, 글자 보기 전에는 경고가 없다", () => {
    const source = readingSource("행정법-2026-제14회-Q26")!;
    expect(source.ocr).toBe(true);
    const html = renderToStaticMarkup(React.createElement(ReadingPrompt, {source, number: 26, heading: "발문"}, "지문 내용"));
    expect(html).toContain("발문");
    expect(html).toContain("글자로 보기");
    expect(html).not.toContain("지문 내용");
    expect(html).not.toContain("자동 인식");
  });
  it("기존 원문과 발문을 중복하지 않는다", () => {
    const source = readingSource("형사법-2022-1-Q9", {originalPaper: true, image: "/existing.webp"})!;
    expect(source.pictures[0].image).toBe("/existing.webp");
    expect(splitReadingStem("발문\n보기", source)).toEqual(["", "발문\n보기"]);
    expect(splitReadingStem("발문\n보기", {pictures: []})).toEqual(["발문", "보기"]);
  });
});
