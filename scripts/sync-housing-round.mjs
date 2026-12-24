/**
 * 주택관리사 앱의 새 회차를 홈페이지 `/housing` 데이터에 더한다(옛 회차는 그대로 둔다).
 *
 *   node scripts/sync-housing-round.mjs --app=~/bomgichul-work/cs-housing          # 대조만(옛 회차 차이 세기)
 *   node scripts/sync-housing-round.mjs --app=~/bomgichul-work/cs-housing --write  # 앱에만 있는 문항을 더해 쓴다
 *
 * sync-housing-content.mjs 는 개념까지 통째로 다시 만들고, 그 뒤 sync-app-explanations.mjs 가 제자리에서
 * 고친 모양(표·선지 머리·그림·복수정답·시험일 판 근거)을 모른다. 그래서 이 스크립트는 두 스크립트가 함께
 * 만든 지금 모양 그대로 앱 문항을 옮기고(`toWeb`), 옛 회차를 같은 규칙으로 다시 옮겨 실린 것과 같은지 먼저 센다.
 * --write 는 홈페이지에 없는 id(새 회차)만 더한다 — 옛 회차 차이는 보고만 한다.
 * 2차 주관식(단답형)은 sync-housing-content.mjs 와 같은 칸(prompt·passage·blanks·explanation·legalSources)만 옮긴다.
 *
 * 편(category)은 홈페이지가 앱과 다르게 갖고 있다(앱은 2026-10 목차를 다시 짰고 홈페이지는 옛 편 이름 그대로).
 * 새 문항의 편은 같은 단원(taxonomy_unit_id)의 옛 문항이 홈페이지에서 쓰는 편으로 맞춘다 — 한 회차만 다른 편
 * 이름으로 갈라지지 않게. 같은 단원 옛 문항이 없으면 앱 편 그대로. 절(subcategory)은 앱 것을 쓴다.
 * 새 문항의 용어 칸(exam-glossary-terms.json)은 옛 문항 다수와 같은 꼴([절])로 단다.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const HOME = process.cwd();
const WRITE = process.argv.includes("--write");
const appArg = process.argv.find((a) => a.startsWith("--app="));
const APP = appArg
  ? path.resolve(appArg.slice(6).replace(/^~(?=\/)/, process.env.HOME ?? "~"))
  : process.env.HOUSING_APP_PATH || "/Users/newsang/housingbomgichul";
const OUT = path.join(HOME, "src", "data", "housing");
const SUBJECTS = ["accounting", "facilities", "civil-law", "housing-law", "housing-admin"];

const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));
const days = readJson(path.join(APP, "data", "exam_days.json"));
const versionsByDate = new Map();
for (const [k, url] of Object.entries(readJson(path.join(APP, "src", "data", "lawVersions.json")))) {
  const [law, date, jo] = k.split("|");
  if (!versionsByDate.has(date)) versionsByDate.set(date, []);
  versionsByDate.get(date).push({ law, jo, url });
}
const squash = (t) => String(t ?? "").replace(/\s+/g, "");
const beforeCurrentNote = (t) => {
  const text = String(t ?? "");
  const i = text.search(/\[(?:개정|판례\s*변경)\]/);
  return i < 0 ? text : text.slice(0, i);
};
/** sync-app-explanations.mjs `attachLawVersions`(housing)와 같은 규칙 */
function lawVersions(q) {
  const date = days[`${String(q.id).replace(/-(?:19|20)\d{2}(?:-.*)?$/, "")}|${q.year}`];
  const texts = [q.explanation_summary, ...(q.items ?? []).map((it) => it.explanation), ...(q.combo_choices ?? []).map((c) => c?.explanation)]
    .map((t) => squash(beforeCurrentNote(t)))
    .join("\n");
  const found = {};
  for (const { law, jo, url } of (date && versionsByDate.get(date)) || []) {
    const [n, sub] = jo.split("의");
    const art = jo.startsWith("별표") ? jo : sub ? `제${n}조의${sub}` : `제${n}조`;
    const short = law.replace(/\s*\((?:NFSC|NFPC|NFTC)\s*[\d.-]+[A-Z]?\)$/, "");
    if ((texts.includes(squash(law)) || texts.includes(squash(short))) && texts.includes(art)) found[`${law}|${jo}`] = url;
  }
  return Object.keys(found).length ? { examDate: date, lawVersions: found } : {};
}
const ALL_ACCEPTED = /전\s*항\s*정답|전\s*원\s*정답/;
function acceptedChoices(q) {
  const numericKeys = (q.items ?? []).map((it) => Number(it.key)).filter((n) => Number.isFinite(n));
  if (ALL_ACCEPTED.test(q.explanation_summary ?? "") && numericKeys.length) return numericKeys;
  if (Array.isArray(q.correct_choices) && q.correct_choices.length > 1) return q.correct_choices.map(Number);
  if (Array.isArray(q.correct_choice) && q.correct_choice.length > 1) return q.correct_choice.map(Number);
  return null;
}

const figures = [];
function toWeb(q) {
  const round = Number(q.round);
  const base = {
    id: q.id,
    year: q.year,
    sourceCode: Number.isFinite(round) && round > 0 ? `제${round}회` : "본시험",
    source: q.source,
    questionNo: q.question_no,
    ...(q.kind ? { kind: q.kind } : {}),
  };
  if (q.kind === "subjective") {
    return {
      ...base,
      prompt: q.prompt,
      passage: q.passage,
      blanks: (q.blanks || []).map((b) => ({ label: b.label, answer: b.answer, type: b.type })),
      explanation: q.explanation,
      ...(q.sources ? { legalSources: q.sources } : {}),
      category: q.category,
      subcategory: q.subcategory,
      items: [],
    };
  }
  const cc = Array.isArray(q.correct_choice) ? q.correct_choice[0] : q.correct_choice;
  const accepted = acceptedChoices(q);
  if (q.figure) figures.push(q.figure);
  return {
    ...base,
    stem: q.stem,
    questionType: q.question_type,
    correctChoice: cc == null ? cc : Number(cc),
    category: q.category,
    subcategory: q.subcategory,
    ...(q.explanation_summary ? { explanationSummary: q.explanation_summary } : {}),
    items: (q.items || []).map((it) => ({ key: it.key, label: it.label, text: it.text, answer: it.answer, explanation: it.explanation })),
    ...(q.table ? { table: q.table } : {}),
    ...(Array.isArray(q.choice_headers) && q.choice_headers.length ? { choiceHeaders: q.choice_headers } : {}),
    ...(q.figure ? { material: { image: q.figure } } : {}),
    ...lawVersions(q),
    ...(accepted ? { correctChoices: accepted } : {}),
  };
}

const sortKeys = (v) =>
  Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v;
const same = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));

const manifest = readJson(path.join(OUT, "manifest.json"));
const report = { 같음: 0, 다름: 0, 더함: 0, 칸: {} };
const examples = [];
const glossaryFile = path.join(HOME, "src", "data", "exam-glossary-terms.json");
const glossary = readJson(glossaryFile);
const remapped = { 단원편: 0, 앱편: 0 };
for (const s of SUBJECTS) {
  const file = path.join(OUT, `${s}.json`);
  const d = readJson(file);
  const byId = new Map(d.exams.map((e) => [e.id, e]));
  const dir = path.join(APP, "src", "data", "subjects", s, "exam");
  const appRows = readdirSync(dir).filter((x) => x.endsWith(".json")).sort().flatMap((f) => readJson(path.join(dir, f)));
  // 단원 → 홈페이지 편(옛 문항 다수결)
  const unitCategory = new Map();
  for (const q of appRows) {
    const old = byId.get(q.id);
    if (!old || !q.taxonomy_unit_id) continue;
    const tally = unitCategory.get(q.taxonomy_unit_id) ?? new Map();
    tally.set(old.category, (tally.get(old.category) ?? 0) + 1);
    unitCategory.set(q.taxonomy_unit_id, tally);
  }
  {
    for (const q of appRows) {
      const web = toWeb(q);
      const old = byId.get(q.id);
      if (!old) {
        const tally = unitCategory.get(q.taxonomy_unit_id);
        if (tally) {
          web.category = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
          remapped.단원편 += 1;
        } else remapped.앱편 += 1;
        if (!glossary[web.id] && web.subcategory) glossary[web.id] = [web.subcategory];
        d.exams.push(web);
        report.더함 += 1;
        continue;
      }
      if (same(old, web)) {
        report.같음 += 1;
        continue;
      }
      report.다름 += 1;
      for (const k of new Set([...Object.keys(old), ...Object.keys(web)])) {
        if (same(old[k], web[k])) continue;
        report.칸[k] = (report.칸[k] ?? 0) + 1;
        if (!["category", "subcategory"].includes(k) && examples.length < 60) examples.push(`${q.id} ${k}\n  웹 ${JSON.stringify(old[k])?.slice(0, 160)}\n  앱 ${JSON.stringify(web[k])?.slice(0, 160)}`);
      }
    }
  }
  d.exams.sort((a, b) => b.year - a.year || a.sourceCode.localeCompare(b.sourceCode, "ko") || a.questionNo - b.questionNo);
  d.years = [...new Set(d.exams.map((e) => e.year))].sort((a, b) => b - a);
  d.sources = [...new Set(d.exams.map((e) => e.sourceCode))].sort((a, b) => a.localeCompare(b, "ko"));
  const m = manifest.find((x) => x.id === s);
  Object.assign(m, { examCount: d.exams.length, years: d.years, sources: d.sources });
  if (WRITE) writeFileSync(file, `${JSON.stringify(d)}\n`);
}
if (WRITE) {
  // 파일 꼴(한 줄에 한 문항, 「", "」·「": "」 띄움, 열쇠 차례대로)을 그대로 지킨다
  const dump = (v) =>
    Array.isArray(v)
      ? `[${v.map(dump).join(", ")}]`
      : v && typeof v === "object"
        ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${dump(x)}`).join(", ")}}`
        : JSON.stringify(v);
  const keys = Object.keys(glossary).sort();
  writeFileSync(glossaryFile, `{\n${keys.map((k) => `  ${JSON.stringify(k)}: ${dump(glossary[k])}`).join(",\n")}\n}\n`);
  writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const fig of figures) {
    const src = path.join(APP, "public", fig);
    const dest = path.join(HOME, "public", fig);
    if (!existsSync(src)) throw new Error(`그림이 없다: ${src}`);
    if (!existsSync(dest)) {
      mkdirSync(path.dirname(dest), { recursive: true });
      copyFileSync(src, dest);
      console.log("그림 복사", fig);
    }
  }
}
console.log(WRITE ? "썼다" : "(대조만 — --write 로 쓴다)", report, remapped);
for (const e of examples) console.log(e);
