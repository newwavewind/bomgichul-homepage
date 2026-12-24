import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CitedText } from "@/components/exam/CitedText";
import { splitCurrentNotes } from "@/lib/current-note";
import { hasMath, splitMath, stripMath } from "@/lib/math-text";

describe("해설 꼬리표", () => {
  it("띄어 쓴 꼬리표와 여러 번 나온 꼬리표를 차례대로 가른다", () => {
    expect(splitCurrentNotes("앞 글. [판례 변경] 바뀐 판례. [개정] 바뀐 법.")).toEqual({
      head: "앞 글. ",
      notes: [{ label: "판례 변경", text: "바뀐 판례." }, { label: "개정 · 현행", text: "바뀐 법." }],
    });
    expect(splitCurrentNotes("꼬리표 없음")).toEqual({ head: "꼬리표 없음", notes: [] });
    expect(splitCurrentNotes("[개정] 현행만")).toEqual({ head: "", notes: [{ label: "개정 · 현행", text: "현행만" }] });
  });

  it("앞 글에는 공인중개사 화면에서만 줄을 긋는다", () => {
    const text = "60일 안에 신고한다. [개정] 60일은 그대로다. [개정] 이름만 바뀌었다.";
    const plain = renderToStaticMarkup(createElement(CitedText, { text }));
    expect(plain).not.toContain("line-through");
    expect(plain).not.toContain("[개정]");
    expect(plain.match(/개정 · 현행/g)).toHaveLength(2);
    expect(renderToStaticMarkup(createElement(CitedText, { text, strikeOld: true }))).toContain("line-through");
  });
});

describe("달러 금액과 수식", () => {
  it("달러 금액은 글 그대로 둔다", () => {
    for (const text of [
      "토지를 $10,000에 취득하였고 공정가치는 $12,000이다.",
      "선적일의 기준환율은 1,000원/$이고 $5,000는 1,000원/$로 바꾼다.",
      "$100 | 거래일 환율(￦1,000/$)",
      "($1=￦110이다.) $5,000",
    ]) {
      expect(hasMath(text)).toBe(false);
      expect(stripMath(text)).toBe(text);
    }
  });

  it("수식은 그대로 수식으로 읽는다", () => {
    const text = "분양률은 $1,000÷500$이고 $\\frac{1}{2}$이다.";
    expect(splitMath(text).filter((part) => part.math).map((part) => part.text)).toEqual(["1,000÷500", "\\frac{1}{2}"]);
  });
});
