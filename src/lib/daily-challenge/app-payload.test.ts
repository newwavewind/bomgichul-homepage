import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { plainMathDeep } from "@/lib/daily-challenge/app-payload";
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
