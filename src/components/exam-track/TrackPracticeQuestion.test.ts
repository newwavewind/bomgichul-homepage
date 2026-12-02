import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import english from "@/data/english/gong9.json";
import gugeo from "@/data/gugeo/gugeo.json";
import type { ExamTrackExam } from "@/lib/exam-track/types";
import { TrackPracticeQuestion } from "./TrackPracticeQuestion";

vi.mock("next/navigation", () => ({ usePathname: () => "/english/exam/gong9" }));
vi.mock("@/lib/client-session", () => ({
  useMe: () => ({ pending: false, user: null }),
  fetchMe: vi.fn(),
}));
// Next supplies the automatic JSX runtime; Vitest also renders imported TSX here.
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

function render(exam: ExamTrackExam) {
  return renderToStaticMarkup(React.createElement(TrackPracticeQuestion, {
    exam, loginNext: "/english/exam/gong9", initialAttemptResult: null, onAttempt: () => {},
  }));
}

describe("practice question materials", () => {
  it("underlines the asked part of each choice for 국어 2020 국가직 2번 (책깨나)", () => {
    const exam = gugeo.exams.find((q) => q.id === "국가직국어-2020-Q2")!;
    const html = render(exam as ExamTrackExam);
    for (const word of ["골아떨어졌겠지", "깨나", "곤욕", "그러고 나서"]) {
      expect(html).toMatch(new RegExp(`<u[^>]*>${word}</u>`));
    }
  });

  it("renders the original recycling passage image before the choices for English 2026 national Q7", () => {
    const exam = english.exams.find((q) => q.year === 2026 && q.sourceCode === "국가직" && q.questionNo === 7)!;
    const html = render(exam as ExamTrackExam);
    expect(html).toContain("national-2026-q6.webp");
    expect(html).toContain("7번 지문(시험지 그림) 크게 보기");
    // 지문 글은 그림과 함께 숨은 글로 남아 화면 읽기·검색이 읽는다
    expect(html).toContain('<figcaption class="sr-only">');
    expect(html).toContain("residual (non-recyclable) waste");
    expect(html.indexOf("<figure")).toBeLessThan(html.indexOf("web-question-choices"));
    for (const item of exam.items) expect(html).toContain(item.text);
  });

  it("renders table cells, the following prompt, and choice column headings", () => {
    const html = render({
      id: "table", year: 2026, sourceCode: "test", questionNo: 1,
      stem: "다음 자료를 보고 계산하시오.", stemTail: "기말 금액으로 옳은 것은?",
      table: { headers: ["구분", "금액"], rows: [["기초", "1,000"]] },
      choiceHeaders: ["차변", "대변"], correctChoice: 1,
      items: [{ key: "1", label: "①", text: "100/200" }, { key: "2", label: "②", text: "300/400" }],
    });
    expect(html).toContain("<table");
    for (const text of ["기초", "1,000", "기말 금액으로 옳은 것은?", "차변", "대변"]) expect(html).toContain(text);
  });

  it("renders 감정평가사 subject notice, model lines one per line, box and table underlines", () => {
    const stem = "아래 모형에서 (ㄱ)균형소득은?\nY=C+I\nC=100+0.6Y";
    const html = render({
      id: "gamjeong", year: 2026, sourceCode: "제37회", questionNo: 41,
      notice: "※ 회계기간은 1월 1일부터 12월 31일까지이다.",
      stem, keepStemLines: true,
      underlines: [[stem.indexOf("(ㄱ)균형소득"), stem.indexOf("(ㄱ)균형소득") + "(ㄱ)균형소득".length], [stem.indexOf("C=100"), stem.indexOf("C=100") + 5]],
      table: [
        { headerRows: [["속성", "독점시장"]], rows: [["균형 가격", { text: "(ㄱ)P > MC", underlines: [[0, 9]] }]] },
        { lead: "○ 표 뒤에 오는 조건 줄", rows: [] },
      ],
      correctChoice: 1,
      items: [{ key: "1", label: "①", text: "500" }, { key: "2", label: "②", text: "600" }],
    });
    expect(html).toContain("과목 공통 전제 보기");
    expect(html).toContain("회계기간은 1월 1일부터");
    // 식 두 줄이 한 줄로 이어 붙지 않는다
    expect(html).toMatch(/>Y=C\+I<\/p>/);
    expect(html).toContain("<u class=\"underline decoration-carbon underline-offset-[3px]\">(ㄱ)균형소득</u>");
    expect(html).toContain(">C=100</u>");
    expect(html).toContain(">(ㄱ)P &gt; MC</u>");
    expect(html).toContain("○ 표 뒤에 오는 조건 줄");
  });

  it("keeps compound statements in the passage and renders numeric answer combinations", () => {
    const html = render({
      id: "combo", year: 2026, sourceCode: "test", questionNo: 2,
      stem: "옳은 것을 모두 고른 것은?", correctChoice: 2,
      items: [{ key: "ㄱ", label: "ㄱ", text: "첫 번째 진술" }, { key: "ㄴ", label: "ㄴ", text: "두 번째 진술" }],
      comboChoices: ["ㄱ", "ㄱ, ㄴ"],
    });
    expect(html).toContain("<fieldset");
    expect(html).toContain("첫 번째 진술");
    expect(html).toContain("두 번째 진술");
    expect(html).toContain("ㄱ, ㄴ");
    expect(html).toMatch(/<span class="[^"]*\bsize-6\b[^"]*">2<\/span>/);
  });
});
