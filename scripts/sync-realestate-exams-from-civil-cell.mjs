/**
 * 공인중개사 6과목 기출(2016~최신)을 공인중개사 앱 저장소(civil-cell)의 최신 데이터로 맞춘다.
 *
 *   node scripts/sync-realestate-exams-from-civil-cell.mjs          # 쓴다
 *   node scripts/sync-realestate-exams-from-civil-cell.mjs --dry    # 바뀌는 수만 센다
 *   CIVIL_CELL=/path/to/civil-cell node scripts/...                 # 앱 경로를 바꿀 때
 *
 * sync-app-explanations.mjs 는 옛 ~/ox-quiz-app 을 읽는다. 공인중개사 앱 원본이 civil-cell 로 옮겨 가
 * 그 뒤의 해설 정독 검토·수식($…$) 표기·2026(제37회) 문항이 홈페이지에 오지 않아, 공인중개사만 따로 맞춘다.
 *
 *   - 이미 실린 해(최신 해 제외): 발문·유형·정답·요약·보기 글·O/X·해설·조합 선지를 제자리에서 바꾼다.
 *     분류·표·그림·보기 묶음(leadEntries 등)은 건드리지 않는다.
 *     복수정답(correctChoices)·시험일 판 링크(lawVersions)는 앱에서 찾은 것만 덧붙이거나 바꾸고 지우지 않는다.
 *   - 최신 해(LATEST): 앱 문항으로 통째로 다시 만든다(분류는 부동산학개론만 앱의 단원 분류를 따른다).
 *   - 다른 시험 데이터는 읽지도 쓰지도 않는다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APP = process.env.CIVIL_CELL ?? path.join(process.env.HOME, "bomgichul-work/civil-cell");
const WEB = path.join(process.cwd(), "src/data/exam-questions");
const DRY = process.argv.includes("--dry");
const LATEST = 2026;
const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));
const rowsOf = (d) => (Array.isArray(d) ? d : d?.questions ?? []);

const SRC = {
  civillaw: "src/data/exam",
  realestate: "src/data/subjects/realestate/exam",
  "broker-law": "src/data/subjects/broker-law/exam",
  "registry-law": "src/data/subjects/registry-law/exam",
  "realestate-tax": "src/data/subjects/realestate-tax/exam",
  "realestate-public-law": "src/data/subjects/realestate-public-law/exam",
};

/** 공인중개사 앱 채점기(pastExamGrade.getCorrectChoiceNos)와 같은 판정 */
const ALL_ACCEPTED = /전\s*항\s*정답|전\s*원\s*정답/;
function acceptedChoices(q) {
  if (ALL_ACCEPTED.test(q.explanation_summary ?? "")) {
    // 앱 채점기는 전항정답이면 보기 모양과 상관없이 1~5 를 모두 정답으로 본다.
    // 보기가 ㄱ·ㄴ·ㄷ 이고 조합 선지(①~⑤)로 고르는 문항(민법 2021-Q77·2024-Q67)도 빠뜨리지 않는다.
    const numericKeys = (q.items ?? []).map((it) => Number(it.key)).filter((n) => Number.isFinite(n));
    if (numericKeys.length) return numericKeys;
    const comboNos = (q.combo_choices ?? []).map((c) => Number(c.no)).filter((n) => Number.isFinite(n));
    return comboNos.length ? comboNos : [1, 2, 3, 4, 5];
  }
  if (Array.isArray(q.correct_choices) && q.correct_choices.length > 1) return q.correct_choices.map(Number);
  if (Array.isArray(q.correct_choice) && q.correct_choice.length > 1) return q.correct_choice.map(Number);
  return null;
}

// 시험일 판 링크 — sync-app-explanations.mjs 와 같은 판정
const DAYS = readJson(path.join(APP, "data/exam_days.json"));
const VERSIONS = new Map();
for (const [k, url] of Object.entries(readJson(path.join(APP, "src/data/lawVersions.json")))) {
  const [law, date, jo] = k.split("|");
  if (!VERSIONS.has(date)) VERSIONS.set(date, []);
  VERSIONS.get(date).push({ law, jo, url });
}
const squash = (t) => String(t ?? "").replace(/\s+/g, "");
const beforeCurrentNote = (t) => {
  const s = String(t ?? "");
  const i = s.search(/\[(?:개정|판례\s*변경)\]/);
  return i < 0 ? s : s.slice(0, i);
};
function lawVersionsFor(q) {
  const date = DAYS[String(q.year)];
  const texts = [q.explanation_summary, ...(q.items ?? []).map((it) => it.explanation), ...(q.combo_choices ?? []).map((c) => c?.explanation)]
    .map((t) => squash(beforeCurrentNote(t)))
    .join("\n");
  const found = {};
  for (const { law, jo, url } of (date && VERSIONS.get(date)) || []) {
    const [n, sub] = jo.split("의");
    const art = jo.startsWith("별표") ? jo : sub ? `제${n}조의${sub}` : `제${n}조`;
    if (texts.includes(squash(law)) && texts.includes(art)) found[`${law}|${jo}`] = url;
  }
  return Object.keys(found).length ? { examDate: date, lawVersions: found } : null;
}

const comboOf = (q) =>
  (q.combo_choices ?? []).map((c) => ({
    no: c.no,
    label: c.label,
    text: c.text,
    isCorrect: Boolean(c.is_correct),
    ...(c.explanation ? { explanation: c.explanation } : {}),
    ...(c.left != null ? { left: c.left } : {}),
    ...(c.middle != null ? { middle: c.middle } : {}),
    ...(c.right != null ? { right: c.right } : {}),
  }));

function toTable(q) {
  const rt = q.reference_table ?? q.table;
  if (!rt || typeof rt !== "object") return null;
  if (rt.layout) throw new Error(`특수 표 모양 ${rt.layout} (${q.id})`);
  const headers = Array.isArray(rt.headers) ? rt.headers.map((h) => String(h ?? "")) : [];
  const rows = (rt.rows ?? []).filter(Array.isArray).map((r) => r.map((c) => String(c ?? "").replace(/\n/g, " ")));
  if (!rows.length) return null;
  return { ...(headers.length ? { headers } : {}), rows, ...(Array.isArray(rt.notes) && rt.notes.length ? { notes: rt.notes.map(String) } : {}) };
}

function buildNew(subject, q) {
  const accepted = acceptedChoices(q);
  const lv = lawVersionsFor(q);
  const table = toTable(q);
  if (q.cash_flow_table || q.lead_entries || q.reference_entries || q.table_header) throw new Error(`안 옮긴 칸 ${q.id}`);
  return {
    subject,
    year: q.year,
    round: q.round,
    questionNo: q.question_no,
    stem: q.stem,
    category: q.category ?? "미분류",
    subcategory: q.subcategory ?? "미분류",
    questionType: q.question_type,
    correctChoice: String(q.correct_choice ?? ""),
    items: (q.items ?? []).map((it) => ({ key: it.key, label: it.label, text: it.text, answer: it.answer, explanation: it.explanation })),
    comboChoices: comboOf(q),
    ...(q.explanation_summary ? { explanationSummary: q.explanation_summary } : {}),
    ...(q.composite_layout ? { compositeLayout: q.composite_layout } : {}),
    ...(table ? { table } : {}),
    free: true,
    ...(lv ?? {}),
    ...(accepted ? { correctChoices: accepted } : {}),
  };
}

const stats = {};
const bump = (k) => (stats[k] = (stats[k] ?? 0) + 1);

function patch(web, q) {
  let changed = false;
  const set = (obj, key, value, stat) => {
    if (value === undefined || value === null || value === "") return; // 앱에 없는 칸은 지우지 않는다
    if (JSON.stringify(obj[key]) === JSON.stringify(value)) return;
    obj[key] = value;
    bump(stat);
    changed = true;
  };
  set(web, "stem", q.stem, "발문");
  set(web, "questionType", q.question_type, "유형");
  set(web, "correctChoice", String(q.correct_choice ?? ""), "정답");
  set(web, "correctChoices", acceptedChoices(q) ?? undefined, "복수정답");
  set(web, "explanationSummary", q.explanation_summary, "요약");
  const byKey = new Map((q.items ?? []).map((it) => [String(it.key), it]));
  for (const item of web.items ?? []) {
    const a = byKey.get(String(item.key));
    if (!a) {
      bump("앱에없는보기");
      continue;
    }
    set(item, "text", a.text, "보기글");
    set(item, "answer", a.answer, "OX");
    set(item, "explanation", a.explanation, "해설");
  }
  if (Array.isArray(web.comboChoices) && web.comboChoices.length && Array.isArray(q.combo_choices) && q.combo_choices.length) {
    set(web, "comboChoices", comboOf(q), "조합선지");
  }
  const lv = lawVersionsFor(q);
  if (lv) {
    set(web, "examDate", lv.examDate, "시험일");
    set(web, "lawVersions", lv.lawVersions, "시험일판링크");
  }
  if (changed) bump("고친문항");
  return changed;
}

const { applyTopicClassification } = await import(pathToFileURL(path.join(APP, "src/data/subjects/realestate/examTopicMap.js")).href);

const summary = [];
for (const [subject, dir] of Object.entries(SRC)) {
  const app = new Map();
  for (let y = 2016; y <= LATEST; y += 1) {
    for (const q of rowsOf(readJson(path.join(APP, dir, `${y}.json`)))) app.set(`${q.year}-${q.question_no}`, q);
  }
  const file = path.join(WEB, `${subject}.json`);
  const list = readJson(file);
  const before = { ...stats };
  let patched = 0;
  let missing = 0;
  const kept = [];
  for (const web of list) {
    if (web.year === LATEST) continue;
    const q = app.get(`${web.year}-${web.questionNo}`);
    if (!q) missing += 1;
    else if (patch(web, q)) patched += 1;
    kept.push(web);
  }
  let latest = rowsOf(readJson(path.join(APP, dir, `${LATEST}.json`)));
  if (subject === "realestate") {
    latest = applyTopicClassification(latest).map((q) => ({ ...q, category: q.unitLabel ?? q.category, subcategory: q.topicLabel ?? q.subcategory }));
  }
  const added = latest.map((q) => buildNew(subject, q)).sort((a, b) => a.questionNo - b.questionNo);
  const out = [...kept, ...added];
  summary.push({ subject, 문항: out.length, 고친문항_옛해: patched, 앱에없음: missing, [`${LATEST}`]: added.length });
  if (!DRY) writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  void before;
}
console.table(summary);
console.log(stats);
