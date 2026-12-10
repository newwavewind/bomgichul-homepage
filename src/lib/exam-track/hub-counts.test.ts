import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PUBLIC_SERVICE_SERIES } from "@/data/public-service/series";
import { manifestExamTotal, manifestExamTotalText, manifestSessionCount, roundRange } from "./hub-counts";

type Row = { id: string; conceptCount: number; examCount: number; years: number[]; sources: string[] };
type SubjectFile = { concepts?: unknown[]; exams: { year: number; sourceCode: string }[] };

const dataRoot = path.join(process.cwd(), "src/data");
const readJson = <T,>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;
const manifestOf = (track: string) => readJson<Row[]>(path.join(dataRoot, track, "manifest.json"));
const subjectOf = (track: string, id: string) => readJson<SubjectFile>(path.join(dataRoot, track, `${id}.json`));

/* manifest 를 쓰는 시험 폴더 전부(허브 카드·설명글이 이 수를 그대로 쓴다) */
const TRACKS = readdirSync(dataRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((track) => {
    try {
      manifestOf(track);
      return true;
    } catch {
      return false;
    }
  });

describe("허브 설명글 수", () => {
  it("문항 수 합과 천 단위 쉼표", () => {
    expect(manifestExamTotal([{ examCount: 295 }, { examCount: 1475 }])).toBe(1770);
    expect(manifestExamTotalText([{ examCount: 295 }, { examCount: 1475 }])).toBe("1,770");
    expect(manifestExamTotalText([])).toBe("0");
  });

  it("노무사·세무사 허브는 manifest 의 실제 문항 수를 쓴다(예전 1,530·1,680 이 아니다)", () => {
    expect(manifestExamTotalText(manifestOf("nomusa"))).not.toBe("1,530");
    expect(manifestExamTotalText(manifestOf("semusa"))).not.toBe("1,680");
    for (const track of ["nomusa", "semusa", "sanan", "sonhae", "haengjeongsa", "gugeo", "english", "history"]) {
      const real = manifestOf(track).reduce((sum, row) => sum + subjectOf(track, row.id).exams.length, 0);
      expect(manifestExamTotal(manifestOf(track)), track).toBe(real);
    }
  });

  it("국어·영어 회차 수(연도 × 출처)가 실제 회차 수와 같다", () => {
    for (const track of ["gugeo", "english"]) {
      const [row] = manifestOf(track);
      const sessions = new Set(subjectOf(track, row.id).exams.map((exam) => `${exam.year}|${exam.sourceCode}`));
      expect(manifestSessionCount(row), track).toBe(sessions.size);
    }
  });

  it("한국사 회차 범위는 sources 의 「제N회」에서 읽는다", () => {
    expect(roundRange(["제81회", "제65회", "제70회"])).toEqual({ count: 3, first: 65, last: 81 });
    expect(roundRange(["국가직"])).toBeNull();
    expect(roundRange([])).toBeNull();
    const sources = manifestOf("history").flatMap((row) => row.sources);
    expect(roundRange(sources)?.count).toBe(sources.length);
  });
});

describe("manifest 와 과목 파일", () => {
  it.each(TRACKS)("%s manifest 의 문항·개념 수가 과목 파일과 같다", (track) => {
    for (const row of manifestOf(track)) {
      const data = subjectOf(track, row.id);
      expect({ id: row.id, examCount: row.examCount, conceptCount: row.conceptCount }).toEqual({
        id: row.id,
        examCount: data.exams.length,
        conceptCount: (data.concepts ?? []).length,
      });
    }
  });

  it("공무원 manifest 에 과목 파일이 모두 실린다(지방세법이 빠졌던 일)", () => {
    const dir = path.join(dataRoot, "public-service");
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".json") && name !== "manifest.json")
      .map((name) => name.slice(0, -".json".length))
      .sort();
    const ids = manifestOf("public-service").map((row) => row.id);
    expect([...ids].sort()).toEqual(files);
    expect(ids).toContain("jibangsebeop");
    // 직렬 표(series.ts)에 있는 과목은 허브 카드가 그려지도록 모두 manifest 에 있어야 한다.
    for (const series of PUBLIC_SERVICE_SERIES) {
      for (const id of series.subjectIds) expect(ids, series.label).toContain(id);
    }
  });
});
