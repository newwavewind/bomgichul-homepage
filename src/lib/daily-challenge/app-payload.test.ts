import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { appStemAndPassage, plainMathDeep } from "@/lib/daily-challenge/app-payload";
import { existsSync } from "node:fs";
import path from "node:path";
import { getEnglishSubject } from "@/lib/english-content";
import { getDailyEligiblePool, getDailyExplanation } from "@/lib/daily-challenge/pool";

const MATH = /\$[^$\n]+\$/;

describe("매일 10문제 앱 응답의 수식", () => {
  it("웹 해설은 수식($…$)을 남기고, 앱으로 보낼 때는 평문으로 바꾼다", async () => {
    const pool = getDailyEligiblePool("real-estate", "realestate");
    const withMath = pool.filter((question) => MATH.test(question.explanation));
    expect(withMath.length).toBeGreaterThan(0);
    const question = withMath[0];
    const structuredExplanation = await getDailyExplanation("real-estate", question);
    const payload = plainMathDeep({ ok: true, review: [{ id: question.id, explanation: question.explanation, structuredExplanation }] });
    const text = JSON.stringify(payload);
    expect(MATH.test(text)).toBe(false);
    expect(text).not.toContain("\\\\frac");
    expect(payload.review[0].id).toBe(question.id);
  });

  it("수식이 없는 글·숫자·null 은 그대로 둔다", () => {
    const value = { a: "가격 $ 표시 없음", n: 3, z: null, list: ["①", { b: "정답은 ②" }] };
    expect(plainMathDeep(value)).toEqual(value);
  });
});

describe("매일 10문제 앱 응답의 영어 그림 지문", () => {
  const exams = getEnglishSubject("gong9")!.exams;
  const pictured = exams.filter((exam) => exam.material?.passageTextIsTranscript);

  it("그림 지문 문항은 그림 파일·지문 글을 함께 들고, 발문에는 지문이 없다", () => {
    expect(pictured.length).toBeGreaterThan(300);
    for (const exam of pictured) {
      expect(existsSync(path.join(process.cwd(), "public", exam.material!.image)), exam.id).toBe(true);
      expect(exam.passageText?.trim(), exam.id).toBeTruthy();
      expect(exam.material!.displayWidth, exam.id).toBeGreaterThan(0);
      expect(exam.stem, exam.id).not.toContain(exam.passageText!.slice(0, 40));
    }
  });

  it("앱에는 그림 이전처럼 「발문 + 빈 줄 + 지문」을 stem 으로, passage 는 비워 보낸다", () => {
    for (const exam of pictured) {
      const sent = appStemAndPassage("english", exam.stem ?? "", { passageText: exam.passageText, material: exam.material });
      expect(sent).toEqual({ stem: `${exam.stem}\n\n${exam.passageText}`, passage: "" });
    }
  });

  it("영어 밖의 시험과 그림이 아닌 문항은 지금처럼 passage 를 따로 보낸다", () => {
    expect(appStemAndPassage("gugeo", "발문", { passageText: "지문", material: { passageTextIsTranscript: true } }))
      .toEqual({ stem: "발문", passage: "지문" });
    expect(appStemAndPassage("english", "발문", { passageText: "지문" })).toEqual({ stem: "발문", passage: "지문" });
    expect(appStemAndPassage("english", "발문\n\nText", {})).toEqual({ stem: "발문\n\nText", passage: "" });
  });
});
