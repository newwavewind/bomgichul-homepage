import { describe, expect, it } from "vitest";
import { pickDailyIds, shiftDateKey } from "./pick";

describe("pickDailyIds", () => {
  const ids = Array.from({ length: 200 }, (_, index) => `q${index}`);

  it("같은 날짜는 같은 10문항이다", () => {
    const a = pickDailyIds(ids, "2026-10-14", "real-estate", 10);
    const b = pickDailyIds(ids, "2026-10-14", "real-estate", 10);
    expect(a).toEqual(b);
    expect(a).toHaveLength(10);
    expect(new Set(a).size).toBe(10);
  });

  it("바로 다음 날은 직전 세트와 겹치지 않는다", () => {
    const today = pickDailyIds(ids, "2026-10-14", "police", 10);
    const next = pickDailyIds(ids, shiftDateKey("2026-10-14", 1), "police", 10);
    expect(next.some((id) => today.includes(id))).toBe(false);
  });

  it("연습 소금은 공식 10문제와 다른 세트를 고른다", () => {
    const ranked = pickDailyIds(ids, "2026-10-14", "housing", 10);
    const practice = pickDailyIds(ids, "2026-10-14", "housing:practice", 10);
    expect(practice).not.toEqual(ranked);
  });
});

describe("pickRotationIds — 문제 모음이 바뀌는 날", () => {
  const before = Array.from({ length: 200 }, (_, index) => `old${index}`);
  const added = Array.from({ length: 25 }, (_, index) => `new${index}`);
  const salt = "real-estate:civillaw";
  const change = "2026-12-04";
  const rotation = [
    { from: "2026-10-17", ids: before },
    { from: change, ids: [...before, ...added] },
  ];

  it("바뀌기 전 날짜는 예전 순환과 똑같다", () => {
    for (let day = "2026-10-17"; day < change; day = shiftDateKey(day, 1)) {
      expect(pickDailyIds(rotation, day, salt, 10)).toEqual(pickDailyIds(before, day, salt, 10));
    }
  });

  it("돌던 바퀴의 남은 문제와 새 문제를 한 번씩 낸 뒤 새 바퀴로 간다", () => {
    // 2026-10-17 부터 48일 = 480문제 → 200문제 바퀴 둘을 돌고 셋째 바퀴 80번째에서 바뀐다
    const thirdCycleStart = shiftDateKey("2026-10-17", 40);
    const seenInCycle = new Set<string>();
    for (let day = thirdCycleStart; day < change; day = shiftDateKey(day, 1)) {
      for (const id of pickDailyIds(rotation, day, salt, 10)) seenInCycle.add(id);
    }
    expect(seenInCycle.size).toBe(80);
    const carry: string[] = [];
    let day = change;
    // 남은 120 + 새 25 = 145 → 14일 반(마지막 날은 새 바퀴와 걸친다)
    for (let index = 0; index < 15; index++, day = shiftDateKey(day, 1)) {
      carry.push(...pickDailyIds(rotation, day, salt, 10));
    }
    const carried = carry.slice(0, 145);
    expect(new Set(carried).size).toBe(145);
    expect(carried.some((id) => seenInCycle.has(id))).toBe(false);
    expect(added.every((id) => carried.includes(id))).toBe(true);
    // 걸친 날도 하루 안에서 겹치지 않는다
    const lastDay = carry.slice(140);
    expect(new Set(lastDay).size).toBe(10);
    // 이어서 새 바퀴(225문제)는 한 번씩
    const next: string[] = carry.slice(145);
    while (next.length < 225) {
      next.push(...pickDailyIds(rotation, day, salt, 10));
      day = shiftDateKey(day, 1);
    }
    expect(new Set(next.slice(0, 225)).size).toBe(225);
  });

  it("이어지는 날끼리 겹치지 않는다", () => {
    let previous = pickDailyIds(rotation, "2026-11-20", salt, 10);
    for (let day = "2026-11-21"; day < "2027-04-01"; day = shiftDateKey(day, 1)) {
      const today = pickDailyIds(rotation, day, salt, 10);
      expect(new Set(today).size).toBe(10);
      expect(today.some((id) => previous.includes(id))).toBe(false);
      previous = today;
    }
  });
});
