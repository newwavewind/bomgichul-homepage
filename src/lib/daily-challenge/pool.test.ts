import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  dailyPoolUsesRounds,
  getDailyEligiblePool,
  getDailyExplanation,
  getDailyPool,
  getDailyRotation,
  getDailySet,
  HISTORY_ROUND_81_FROM,
  HOUSING_ROUND_29_FROM,
  YOUTH_ROUND_25_FROM,
} from "@/lib/daily-challenge/pool";

describe("history daily eligible pool", () => {
  it("limits history to the latest 10 rounds (~500 questions)", () => {
    const pool = getDailyEligiblePool("history", "simhwa");
    const rounds = [
      ...new Set(
        pool
          .map((question) => question.round)
          .filter((round): round is number => typeof round === "number"),
      ),
    ].sort((a, b) => b - a);

    expect(dailyPoolUsesRounds("history", "simhwa")).toBe(true);
    expect(rounds).toEqual([80, 79, 78, 77, 76, 75, 74, 73, 72, 71]);
    expect(pool.length).toBe(500);
    expect(pool.every((question) => question.round != null && question.round >= 71)).toBe(
      true,
    );
  });

  it("keeps salt subject id as history:simhwa via subjectId field", () => {
    const full = getDailyPool("history").filter((q) => q.subjectId === "simhwa");
    expect(full.length).toBe(850);
    expect(full.every((q) => q.subjectId === "simhwa")).toBe(true);
  });

  it("keeps rounds 71–80 before the round-81 switch and moves to 72–81 from it", () => {
    const roundsOn = (dateKey: string) =>
      [...new Set(getDailyEligiblePool("history", "simhwa", dateKey).map((q) => q.round))].sort(
        (a, b) => (b ?? 0) - (a ?? 0),
      );
    expect(roundsOn("2026-12-02")).toEqual([80, 79, 78, 77, 76, 75, 74, 73, 72, 71]);
    expect(roundsOn(HISTORY_ROUND_81_FROM)).toEqual([81, 80, 79, 78, 77, 76, 75, 74, 73, 72]);
    expect(getDailyEligiblePool("history", "simhwa", HISTORY_ROUND_81_FROM)).toHaveLength(500);
  });

  it("does not change today's official set or the earlier rotation by adding round 81", () => {
    const rotation = getDailyRotation("history", "simhwa");
    expect(rotation[0]?.ids).toHaveLength(500);
    expect(rotation[0]?.ids.some((id) => id.includes(":제81회:"))).toBe(false);
    expect(rotation.at(-1)?.from).toBe(HISTORY_ROUND_81_FROM);
    const today = getDailySet("history", "2026-12-02", "ranked", "simhwa");
    expect(today).toHaveLength(10);
    expect(today.every((q) => q.round !== 81)).toBe(true);
  });
});

describe("youth and housing daily pools move to the latest 10 rounds on their switch days", () => {
  const roundsOn = (slug: string, subjectId: string, dateKey: string) =>
    [...new Set(getDailyEligiblePool(slug, subjectId, dateKey).map((q) => q.round))].sort(
      (a, b) => (b ?? 0) - (a ?? 0),
    );

  it("keeps youth rounds 16–24 until the round-25 switch, then rounds 16–25 (2017–2026)", () => {
    expect(YOUTH_ROUND_25_FROM).toBe("2099-01-01");
    expect(roundsOn("youth", "g2_gajok", "2026-12-02")).toEqual([24, 23, 22, 21, 20, 19, 18, 17, 16]);
    expect(roundsOn("youth", "g2_gajok", YOUTH_ROUND_25_FROM)).toEqual([25, 24, 23, 22, 21, 20, 19, 18, 17, 16]);
    expect(getDailyEligiblePool("youth", "g2_gajok", YOUTH_ROUND_25_FROM)).toHaveLength(250);
    const today = getDailySet("youth", "2026-12-02", "ranked", "g2_gajok");
    expect(today).toHaveLength(10);
    expect(today.every((q) => q.round !== 25)).toBe(true);
    expect(getDailyRotation("youth", "g2_gajok")[0]?.ids.some((id) => id.includes(":제25회:"))).toBe(false);
  });

  it("keeps housing rounds 23–28 through 2026-12-02 and adds round 29 from 2026-12-03", () => {
    expect(HOUSING_ROUND_29_FROM).toBe("2026-12-03");
    expect(roundsOn("housing", "accounting", "2026-12-02")).toEqual([28, 27, 26, 25, 24, 23]);
    expect(roundsOn("housing", "accounting", HOUSING_ROUND_29_FROM)).toEqual([29, 28, 27, 26, 25, 24, 23]);
    expect(getDailyEligiblePool("housing", "accounting", HOUSING_ROUND_29_FROM)).toHaveLength(280);
    // 2차는 주관식(단답형 16문항)을 매일 10문제에 내지 않는다 — 객관식 24문항씩
    expect(getDailyEligiblePool("housing", "housing-law", HOUSING_ROUND_29_FROM)).toHaveLength(168);
    const today = getDailySet("housing", "2026-12-02", "ranked", "accounting");
    expect(today).toHaveLength(10);
    expect(today.every((q) => q.round !== 29)).toBe(true);
    const rotation = getDailyRotation("housing", "accounting");
    expect(rotation.at(-1)?.from).toBe(HOUSING_ROUND_29_FROM);
    expect(rotation[0]?.ids.some((id) => id.includes(":제29회:"))).toBe(false);
  });
});

describe("daily review uses the published exam explanations", () => {
  it.each([
    "public-service", "police", "housing", "social-worker", "english", "history",
  ])("resolves the exact question from the %s route", async (slug) => {
    const daily = getDailyPool(slug).find(({ explanation }) => explanation.length > 0);
    expect(daily).toBeDefined();
    const review = await getDailyExplanation(slug, daily!);
    expect(review?.question).toMatchObject({
      year: daily!.year,
      questionNo: Number(daily!.href.split("/").at(-1)),
      stem: daily!.stem,
    });
  });

  it("preserves choice citations, glossary and statement verdicts", async () => {
    const appraisal = getDailyPool("housing").find(({ href }) => href.endsWith("/accounting/2024/%EC%A0%9C27%ED%9A%8C/1"));
    expect(appraisal).toBeDefined();
    const review = await getDailyExplanation("housing", appraisal!);
    expect(review?.question.items[0]?.sources?.[0]?.label).toContain("계속기업 가정");
    expect(Object.keys(review?.glossaryByChoice ?? {})).not.toHaveLength(0);

    const combined = getDailyPool("real-estate").find(({ href }) => href === "/exam/civillaw/2024/48");
    expect(combined).toBeDefined();
    const combinationReview = await getDailyExplanation("real-estate", combined!);
    expect(combinationReview?.question.comboChoices).toHaveLength(5);
    expect(combinationReview?.question.items.map(({ answer }) => answer)).toEqual(["X", "O", "X"]);
  });
});
