import { describe, expect, it } from "vitest";
import {
  collectFavoriteSubjectIds,
  expandSeriesSubjectIds,
  favoriteKey,
  isHubExamId,
  parseFavoriteKey,
} from "@/lib/hub-favorites";

describe("hub-favorites helpers", () => {
  it("recognizes exam ids and favorite keys", () => {
    expect(isHubExamId("public-service")).toBe(true);
    expect(isHubExamId("nope")).toBe(false);
    expect(favoriteKey("subject", "hangjunghak")).toBe("subject:hangjunghak");
    expect(parseFavoriteKey("series:ilban-haengjeong")).toEqual({
      type: "series",
      id: "ilban-haengjeong",
    });
  });

  it("expands series favorites into subject ids", () => {
    const expanded = expandSeriesSubjectIds(["ilban-haengjeong"]);
    expect(expanded.has("haengjeongbeop")).toBe(true);
    expect(expanded.has("hangjunghak")).toBe(true);
  });

  it("merges subject and series favorites", () => {
    const ids = collectFavoriteSubjectIds([
      { target_type: "subject", target_id: "bokji" },
      { target_type: "series", target_id: "ilban-haengjeong" },
    ]);
    expect(ids.has("bokji")).toBe(true);
    expect(ids.has("hangjunghak")).toBe(true);
  });

  it("ignores exam-level favorites when collecting subjects", () => {
    const ids = collectFavoriteSubjectIds([
      { target_type: "exam", target_id: "history" },
      { target_type: "subject", target_id: "simhwa" },
    ]);
    expect(ids.has("simhwa")).toBe(true);
    expect(ids.has("history")).toBe(false);
  });
});
