import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lazyData } from "./lazy";
import { DataNotLoadedError, dataStoreState, rememberData } from "./state";

const read = (key: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src/data", key), "utf8"));

describe("lazyData 는 진짜 JSON 과 똑같이 보인다", () => {
  it("객체 뿌리", () => {
    const key = "youth/g1_sagye.json";
    const real = read(key);
    const lazy = lazyData(key, "object") as typeof real;
    expect(JSON.stringify(lazy)).toBe(JSON.stringify(real));
    expect(Object.keys(lazy)).toEqual(Object.keys(real));
    expect({ ...lazy }).toEqual(real);
    expect(Object.entries(lazy).length).toBe(Object.entries(real).length);
    expect("exams" in lazy).toBe(true);
    expect(Object.getPrototypeOf(lazy)).toBe(Object.prototype);
    expect(lazy.constructor).toBe(Object);
    expect(lazy.exams.length).toBe(real.exams.length);
    expect(Object.hasOwn(lazy, "exams")).toBe(true);
    expect(Array.isArray(lazy)).toBe(false);
  });

  it("배열 뿌리", () => {
    const keys = readFileSync(path.join(process.cwd(), "src/data/exam-glossary-terms.json"), "utf8").trimStart()[0] === "["
      ? ["exam-glossary-terms.json"] : [];
    for (const key of keys) {
      const real = read(key);
      const lazy = lazyData(key, "array") as unknown[];
      expect(Array.isArray(lazy)).toBe(true);
      expect(lazy.length).toBe(real.length);
      expect([...lazy]).toEqual(real);
      expect(lazy.map(x => x)).toEqual(real);
      expect(JSON.stringify(lazy)).toBe(JSON.stringify(real));
    }
  });

  it("Workers 에서 미리 읽지 않은 묶음은 이름을 남기고 멈춘다", () => {
    const state = dataStoreState();
    state.mode = "workers";
    state.cache.clear();
    state.cachedBytes = 0;
    try {
      const scope = { loaded: new Map(), misses: new Set<string>() };
      state.als.run(scope, () => {
        const lazy = lazyData("youth/g1_beop.json", "object") as { exams: unknown[] };
        expect(() => lazy.exams).toThrow(DataNotLoadedError);
        expect([...scope.misses]).toEqual(["youth/g1_beop.json"]);
        rememberData("youth/g1_beop.json", read("youth/g1_beop.json"), 1);
        expect(lazy.exams.length).toBeGreaterThan(0);
      });
    } finally {
      state.mode = "node";
    }
  });

  it("예산을 넘으면 오래된 것부터 밀어낸다", () => {
    const state = dataStoreState();
    state.cache.clear();
    state.cachedBytes = 0;
    const budget = state.budgetBytes;
    state.budgetBytes = 10;
    try {
      rememberData("a", 1, 6);
      rememberData("b", 2, 6);
      expect([...state.cache.keys()]).toEqual(["b"]);
    } finally {
      state.budgetBytes = budget;
      state.cache.clear();
      state.cachedBytes = 0;
    }
  });
});
