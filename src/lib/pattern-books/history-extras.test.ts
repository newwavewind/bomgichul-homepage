// 사료 한국사 패턴 기본서 보강(12-10) — 홈페이지 정본이 앱(사료 한국사 1.3.20)과 같은 절·같은 출처·같은 연표인지 본다.
// 앱 사본이 없는 곳(다른 맥 등)에서는 앱 대조만 건너뛴다. 앱 사본 자리: HISTORY_APP_DIR 또는 ~/bomgichul-work/cs-history
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { PatternBook, PatternSection } from "./types";
import { centuryOf } from "./era";
import { applyHistoryPatternExtras } from "../../../scripts/apply-history-pattern-extras.mjs";

const bookFile = join(process.cwd(), "data/pattern-books/history--simhwa.json.gz");
const readBook = () => JSON.parse(gunzipSync(readFileSync(bookFile)).toString("utf8")) as PatternBook;
const appDir = join(process.env.HISTORY_APP_DIR ?? join(homedir(), "bomgichul-work/cs-history"), "src/data/subjects/history/patternBook");
const hasApp = existsSync(join(appDir, "meta.json"));

type EraSource = { label: string; href: string; body?: string };
type Extras = PatternSection & {
  era?: { text: string; source?: EraSource };
  eraSplit?: { label: string; years: string; source?: EraSource }[];
  eraParallel?: { country: string; label: string; years?: string; why?: string; source?: EraSource }[];
};
const sectionsOf = (book: PatternBook) => book.volumes.flatMap(volume => volume.sections) as Extras[];

describe("사료 한국사 패턴 기본서 보강", () => {
  it("정본에 연표·왕별 연표·같은 때 다른 나라가 실리고 위키 출처가 남지 않는다", () => {
    const sections = sectionsOf(readBook());
    expect(sections.filter(section => section.era?.text).length).toBe(156);
    expect(sections.filter(section => section.eraSplit?.length).length).toBe(85);
    expect(sections.flatMap(section => section.eraSplit ?? []).length).toBe(289);
    expect(sections.filter(section => section.eraParallel?.length).length).toBe(15);
    expect(sections.flatMap(section => section.eraParallel ?? []).length).toBe(21);
    const sources = sections.flatMap(section => [
      ...(section.backgroundSources ?? []),
      ...section.rules.flatMap(rule => [...(rule.sources ?? []), ...(rule.terms ?? []).flatMap(term => term.sources ?? [])]),
    ]);
    expect(sources.filter(source => /wikipedia/u.test(source.href ?? "") || /위키백과/u.test(source.label))).toEqual([]);
  });

  it("보강을 다시 돌려도 바뀌지 않는다", () => {
    const book = readBook();
    const before = JSON.stringify(book);
    const report = applyHistoryPatternExtras(book);
    expect(report.problems).toEqual([]);
    expect(JSON.stringify(book)).toBe(before);
  });

  it.skipIf(!hasApp)("앱 1.3.20 자료와 절·글·출처·연표가 같다", () => {
    const meta = JSON.parse(readFileSync(join(appDir, "meta.json"), "utf8")) as { volumes: { file: string }[] };
    const appSections = meta.volumes.flatMap(volume =>
      (JSON.parse(readFileSync(join(appDir, `${volume.file}.json`), "utf8")) as { sections: Extras[] }).sections);
    const webSections = sectionsOf(readBook()).map(section => ({
      ...section,
      rules: section.rules.map(({ saryoIds, ...rule }) => ({ ...rule, saryoIds: saryoIds && undefined, references: rule.references?.map(({ id, label }) => ({ id, label })) })),
    }));
    expect(webSections.map(section => section.id)).toEqual(appSections.map(section => section.id));
    for (const [index, section] of webSections.entries()) {
      expect(JSON.parse(JSON.stringify(section))).toEqual(appSections[index]);
    }
  });

  it.skipIf(!hasApp)("근거 상자 — 이어지는 대목(point)·근거 글 요약이 앱(12-15)과 같다", () => {
    const meta = JSON.parse(readFileSync(join(appDir, "meta.json"), "utf8")) as { volumes: { file: string }[] };
    const appSections = meta.volumes.flatMap(volume =>
      (JSON.parse(readFileSync(join(appDir, `${volume.file}.json`), "utf8")) as { sections: Extras[] }).sections);
    const sourcesOf = (section: Extras) => ({
      background: section.backgroundSources ?? [],
      rules: section.rules.map(rule => ({ sources: rule.sources ?? [], terms: (rule.terms ?? []).map(term => term.sources ?? []) })),
    });
    const book = readBook();
    expect(sectionsOf(book).map(sourcesOf)).toEqual(appSections.map(sourcesOf));
    const articles = JSON.parse(readFileSync(join(appDir, "sourceArticles.json"), "utf8")) as Record<string, { summary: string; facts?: string[] }>;
    for (const [href, article] of Object.entries(book.sourceArticles ?? {})) expect(article).toEqual(articles[href]);
    expect(Object.keys(book.sourceArticles ?? {}).length).toBe(956);
  });

  it("세기는 앱과 같은 규칙으로 붙인다", () => {
    expect(centuryOf("331~384년")).toBe("4세기");
    expect(centuryOf("기원전 194년, 기원전 108년")).toBe("기원전 2세기");
    expect(centuryOf("약 70만 년 전부터")).toBeNull();
    expect(centuryOf("1863~1907년")).toBe("19~20세기");
  });

  it("책 이름은 앱처럼 「사료 한국사」로 띄어 쓴다", () => {
    expect(readBook().title).toBe("사료 한국사");
  });

  it.skipIf(!hasApp)("관련 사료는 앱 saryoForRule 과 같은 사료를 같은 차례로, 그림은 앱과 같은 공개 R2", () => {
    const saryo = JSON.parse(readFileSync(join(appDir, "../saryo.json"), "utf8")) as { id: string; title: string; exams?: string[]; images?: { file: string }[] }[];
    const byId = new Map(saryo.map(item => [item.id, item]));
    const byExam = new Map<string, string[]>();
    for (const item of saryo) for (const exam of item.exams ?? []) byExam.set(exam, [...(byExam.get(exam) ?? []), item.id]);
    const book = readBook();
    for (const section of sectionsOf(book)) for (const rule of section.rules) {
      const seen: string[] = [];
      for (const reference of rule.references ?? []) for (const id of byExam.get(reference.id) ?? []) if (!seen.includes(id)) seen.push(id);
      expect(rule.saryoIds ?? []).toEqual(seen.slice(0, 3));
      for (const id of rule.saryoIds ?? []) {
        const card = book.saryoCards?.[id];
        expect(card?.title).toBe(byId.get(id)?.title);
        expect(card?.src).toBe(`https://pub-018addf460ef45fcad17018a675217b0.r2.dev/history-assets${byId.get(id)?.images?.[0].file}`);
      }
    }
  });
});
