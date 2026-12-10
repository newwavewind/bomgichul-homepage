import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXAM_TRACKS } from "./config";
import { trackConceptSeoTitle, trackSessionSubjectName, trackSubjectName } from "./subject-title";

const manifestLabels = (track: string): string[] =>
  (JSON.parse(readFileSync(path.join(process.cwd(), "src/data", track, "manifest.json"), "utf8")) as { label: string }[]).map(
    (row) => row.label,
  );

describe("시험·과목 이름 한 번만", () => {
  it("과목 이름이 시험 이름을 담으면 한 번만 쓴다", () => {
    expect(trackSubjectName("공무원 국어", "9급 공무원 국어")).toEqual({ name: "9급 공무원 국어", merged: true });
    expect(trackSubjectName("공무원 영어", "9급 영어")).toEqual({ name: "9급 공무원 영어", merged: true });
    expect(trackSubjectName("공인노무사", "민법")).toEqual({ name: "공인노무사 민법", merged: false });
    expect(trackSubjectName("사회복지사 1급", "사회복지법제론")).toEqual({ name: "사회복지사 1급 사회복지법제론", merged: false });
  });

  it("회차·문항 제목: 겹치는 시험만 순서를 바꾸고 나머지는 예전 그대로", () => {
    expect(trackSessionSubjectName("공무원 국어", "국가직", "9급 공무원 국어")).toBe("국가직 9급 공무원 국어");
    expect(trackSessionSubjectName("공무원 영어", "국가직", "9급 영어")).toBe("국가직 9급 공무원 영어");
    expect(trackSessionSubjectName("세무사", "제63회", "재정학")).toBe("세무사 제63회 재정학");
    expect(trackSessionSubjectName("경찰공무원", "1차", "헌법")).toBe("경찰공무원 1차 헌법");
  });

  it("실제 트랙에서 제목이 바뀌는 것은 국어·영어뿐이다", () => {
    const merged = EXAM_TRACKS.flatMap((track) =>
      manifestLabels(track.basePath.slice(1))
        .filter((label) => trackSubjectName(track.label, label).merged)
        .map((label) => `${track.id}:${label}`),
    );
    expect(merged.sort()).toEqual(["english:9급 영어", "gugeo:9급 공무원 국어"]);
  });
});

describe("같은 제목 개념", () => {
  it("과목 안에 같은 제목이 있으면 장 이름을 앞에 붙인다", () => {
    const concepts = [
      { slug: "lw-612", chapterKo: "가정폭력방지법", sectionKo: "피해자 보호와 시설", titleKo: "피해자 보호와 시설" },
      { slug: "lw-613", chapterKo: "성폭력방지법", sectionKo: "피해자 보호와 시설", titleKo: "피해자 보호와 시설" },
      { slug: "lw-001", chapterKo: "사회보장기본법", sectionKo: "사회보장의 정의", titleKo: "사회보장의 정의" },
    ];
    expect(trackConceptSeoTitle(concepts, concepts[0])).toBe("가정폭력방지법 피해자 보호와 시설");
    expect(trackConceptSeoTitle(concepts, concepts[1])).toBe("성폭력방지법 피해자 보호와 시설");
    expect(trackConceptSeoTitle(concepts, concepts[2])).toBe("사회보장의 정의");
  });

  it("사회복지법제론 개념 제목이 모두 다르다", () => {
    const data = JSON.parse(readFileSync(path.join(process.cwd(), "src/data/social-worker/law.json"), "utf8")) as {
      concepts: { slug: string; chapterKo?: string; sectionKo?: string; titleKo: string }[];
    };
    const titles = data.concepts.map((concept) => trackConceptSeoTitle(data.concepts, concept));
    expect(new Set(titles).size).toBe(titles.length);
  });
});
