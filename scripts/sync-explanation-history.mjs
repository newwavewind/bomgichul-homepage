/**
 * 앱에서 고친 선지 해설과 그 「해설 기록」을 홈페이지에 싣는다.
 *
 *   node scripts/sync-explanation-history.mjs          # 쓴다
 *   node scripts/sync-explanation-history.mjs --dry    # 무엇이 바뀌는지 세기만
 *   node scripts/sync-explanation-history.mjs --list   # 바꾸지 않은 선지·글이 달랐던 선지를 모두 적는다
 *   node scripts/sync-explanation-history.mjs --app admin=/다른/작업본   # 앱 작업본 자리를 바꾼다(여러 번 가능)
 *
 * 원천은 앱마다 있는 src/data/explanationHistory.json 의 entries 다. 열쇠는 「문항 id::선지 key」,
 * 조합 선지는 「@combo-번호」, 단답형은 「@short」다. 값은 V2 부터의 버전 목록이고, V1 은 첫 항목의 before 다.
 *
 *   - 바꾸는 것은 그 선지의 해설과 버전 숫자(explanationVersion), 해설에 딸린 근거 링크뿐이다.
 *     발문·지문·선지·정답·분류는 건드리지 않는다. 선지 글이나 O/X 가 앱과 다르면 그 선지를 통째로 건너뛴다.
 *   - 버전 내용은 public/explanation-history/<트랙>-<과목>.json 에 따로 쓴다. 표식을 누를 때만 받아 온다.
 *     index.json 은 「문항 id 앞머리 → 파일 이름」이다. 앞머리가 겹치는 과목(민법 등)이 있어 목록으로 둔다.
 *   - 여러 번 돌려도 결과가 같다. 앱 작업본이 없으면 그 앱은 건너뛰고 이미 실은 기록을 남겨 둔다.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const HOME = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DRY = process.argv.includes("--dry");
const LIST = process.argv.includes("--list");
const BASE = "/Users/newsang/ox-quiz-app/artifacts/explanation-history-20261223";

const RE_SUBJECTS = {
  civillaw: "민법",
  realestate: "부동산",
  "broker-law": "공인중개사법",
  "realestate-public-law": "부동산공법",
  "realestate-tax": "부동산세법",
  "registry-law": "부동산공시법령",
};
const bySubjectSource = (q) => `${q.id.split("-")[0]}|${q.year}|${q.source_code}`;
const byYear = (q) => String(q.year);
/** 앱 키 → [이름, 홈페이지 데이터 폴더, 기록 파일의 트랙 이름, exam_days.json 열쇠] */
const APPS = {
  admin: ["공무원", "public-service", "public-service", bySubjectSource],
  gu: ["공무원 국어", "gugeo", "gugeo"],
  eng: ["공무원 영어", "english", "english"],
  fire: ["소방", "firefighter", "firefighter", bySubjectSource],
  history: ["한국사", "history", "history"],
  sw: ["사회복지사", "social-worker", "social-worker", byYear],
  son: ["손해평가사", "sonhae", "sonhae"],
  youth: ["청소년상담사", "youth", "youth", byYear],
  mul: ["물류관리사", "mullyu", "mullyu", byYear],
  civil: ["공인중개사", "exam-questions", "real-estate", byYear],
  police: ["경찰", "police", "police", (q) => `${q.year}-${q.round}`],
  gam: ["감정평가사", "gamjeong", "gamjeong", byYear],
  gyb: ["경비지도사", "gyeongbi", "gyeongbi", byYear],
  ho: ["주택관리사", "housing", "housing", (q) => `${q.id.replace(/-(?:19|20)\d{2}(?:-.*)?$/, "")}|${q.year}`],
  nom: ["공인노무사", "nomusa", "nomusa"],
  hjs: ["행정사", "haengjeongsa", "haengjeongsa"],
  san: ["산업안전지도사", "sanan", "sanan", byYear],
  semusa: ["세무사", "semusa", "semusa"],
};
const roots = Object.fromEntries(Object.keys(APPS).map((app) => [app, path.join(BASE, `review-${app}`)]));
process.argv.forEach((arg, i) => {
  if (arg !== "--app") return;
  const [app, dir] = (process.argv[i + 1] ?? "").split(/=(.*)/s);
  if (!APPS[app] || !dir) throw new Error("--app 뒤에는 「앱키=작업본 경로」를 적는다");
  roots[app] = path.resolve(dir);
});

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const squash = (t) => String(t ?? "").replace(/\s+/g, "");
/** 문제 글 견주기. 가운뎃점은 앱이 ․·‧ 를 ㆍ 하나로 모아 적어 글자만 다르다. */
const sameText = (a, b) => squash(a).replace(/[․‧・ㆍ]/g, "·") === squash(b).replace(/[․‧・ㆍ]/g, "·");
const examsOf = (d) => (Array.isArray(d) ? d : d?.exams ?? []);

// ── 앱 읽기 ───────────────────────────────────────────────────────────────
function loadAppQuestions(root) {
  const data = path.join(root, "src", "data");
  const subjects = path.join(data, "subjects");
  const dirs = [path.join(data, "exam")];
  if (existsSync(subjects)) dirs.push(...readdirSync(subjects).sort().map((s) => path.join(subjects, s, "exam")));
  const map = new Map();
  for (const dir of dirs.filter(existsSync)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json") && x !== "index.json").sort()) {
      const d = readJson(path.join(dir, f));
      for (const q of Array.isArray(d) ? d : d?.questions ?? []) if (q?.id && !map.has(q.id)) map.set(q.id, q);
    }
  }
  return map;
}

/** 시험일 판 조문 표. 열쇠 가운데 칸은 앱에 따라 시험일이거나 연도다. */
function loadLawVersions(root) {
  const days = path.join(root, "data", "exam_days.json");
  const versions = path.join(root, "src", "data", "lawVersions.json");
  const byWhen = new Map();
  if (existsSync(versions)) {
    for (const [k, url] of Object.entries(readJson(versions))) {
      const [law, when, jo] = k.split("|");
      if (!byWhen.has(when)) byWhen.set(when, []);
      byWhen.get(when).push({ law, jo, url });
    }
  }
  return { days: existsSync(days) ? readJson(days) : {}, byWhen };
}

// ── 근거 링크: sync-app-explanations.mjs·convert-app-track.mjs 와 같은 규칙 ──────
const beforeCurrentNote = (t) => String(t ?? "").split(/\[(?:개정|판례\s*변경)\]/)[0];
function isCited(texts, law, jo) {
  const [n, sub] = jo.split("의");
  const art = jo.startsWith("별표") ? jo : sub ? `제${n}조의${sub}` : `제${n}조`;
  if (!texts.includes(art)) return false;
  const short = law.replace(/\s*\((?:NFSC|NFPC|NFTC)\s*[\d.-]+[A-Z]?\)$/, "");
  const base = law.replace(/\s*시행(령|규칙)$/, "");
  return texts.includes(squash(law)) || texts.includes(squash(short)) ||
    (base !== law && texts.includes(squash(base)) && texts.includes(law.endsWith("령") ? "시행령" : "시행규칙"));
}
function syncLawVersions(web, q, dayKey, law) {
  const raw = String((dayKey && law.days[dayKey(q)]) ?? web.examDate ?? "");
  const date = raw.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const texts = [web.explanationSummary, ...(web.items ?? []).map((it) => it.explanation), ...(web.comboChoices ?? []).map((c) => c?.explanation)]
    .map((t) => squash(beforeCurrentNote(t))).join("\n");
  const found = {};
  for (const [k, url] of Object.entries(web.lawVersions ?? {})) {
    const [name, jo] = k.split("|");
    if (isCited(texts, name, jo)) found[k] = url;
  }
  for (const { law: name, jo, url } of law.byWhen.get(date) ?? law.byWhen.get(date.slice(0, 4)) ?? []) {
    if (isCited(texts, name, jo)) found[`${name}|${jo}`] = url;
  }
  const before = JSON.stringify([web.examDate, web.lawVersions]);
  if (Object.keys(found).length) {
    web.examDate = date;
    web.lawVersions = found;
  } else {
    delete web.examDate;
    delete web.lawVersions;
  }
  return JSON.stringify([web.examDate, web.lawVersions]) !== before;
}

// ── 홈페이지 문항 파일: 원래 꼴 그대로 쓴다 ───────────────────────────────────
/** 문항 하나가 차지하는 글자 자리 [시작, 끝). 파일 전체 꼴이 섞여 있을 때 그 문항만 갈아 끼운다. */
function objectSpans(text) {
  const spans = [];
  const stack = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      for (i += 1; text[i] !== '"'; i += 1) if (text[i] === "\\") i += 1;
    } else if (ch === "{") stack.push(i);
    else if (ch === "}") spans.push([stack.pop(), i + 1]);
  }
  return spans;
}
function serializeLike(source, original, changed, data) {
  for (const indent of [0, 2, 1, 4]) {
    for (const tail of ["\n", ""]) {
      if (JSON.stringify(original, null, indent) + tail === source) return JSON.stringify(data, null, indent) + tail;
    }
  }
  const oldById = new Map(examsOf(original).map((e) => [e.id, e]));
  const spans = objectSpans(source);
  // 경찰학 일부 문항은 조합 선지만 한 줄에 하나씩 적혀 있다: { "no": 1, "label": "①", … }
  const oneLineCombos = (text) => text.replace(/\{\s*"no": [^{}]*\}/g, (combo) => combo.replace(/\s*\n\s*/g, " "));
  const edits = changed.map((web) => {
    const old = oldById.get(web.id);
    for (const [start, end] of spans) {
      const pad = source.slice(source.lastIndexOf("\n", start) + 1, start);
      if (!/^\s*$/.test(pad)) continue;
      const pretty = (value) => JSON.stringify(value, null, 2).replaceAll("\n", `\n${pad}`);
      const print = [pretty, (value) => oneLineCombos(pretty(value))].find((p) => source.slice(start, end) === p(old));
      if (print) return [start, end, print(web)];
    }
    // 처음 보는 꼴이면 멈추지 않고 그 문항만 보통 꼴로 다시 적는다. 자료는 같고 줄 모양만 달라진다.
    const same = JSON.stringify(old);
    const span = spans.find(([start, end]) => source.slice(start, end).includes(JSON.stringify(web.id)) &&
      JSON.stringify(JSON.parse(source.slice(start, end))) === same);
    if (!span) throw new Error(`파일에서 문항을 찾지 못했다: ${web.id}`);
    reshaped.push(web.id);
    return [...span, JSON.stringify(web, null, 2)];
  });
  let out = source;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + text + out.slice(end);
  if (JSON.stringify(JSON.parse(out)) !== JSON.stringify(data)) throw new Error("갈아 끼운 결과가 다르다");
  return out;
}

/** 해설이 놓인 칸과, 앱의 같은 칸이 같은 문제를 말하는지 */
function findSlot(web, q, key) {
  if (key === "@short") {
    const blanks = (x) => (x.blanks ?? []).map((b) => `${b.label}=${b.answer}`).join("|");
    const same = sameText(web.prompt, q.prompt) && sameText(web.passage, q.passage) && sameText(blanks(web), blanks(q));
    return { slot: web, app: q, problem: same ? null : "단답형 지문·정답이 앱과 다름" };
  }
  if (key.startsWith("@combo-")) {
    const no = Number(key.slice(7));
    const slot = (web.comboChoices ?? []).find((c) => c && typeof c === "object" && Number(c.no) === no);
    const app = (q.combo_choices ?? []).find((c) => Number(c?.no) === no);
    if (!slot || !app) return { problem: "조합 선지가 없음" };
    if (!sameText(slot.text, app.text)) return { problem: "선지 글이 앱과 다름" };
    return { slot, app, problem: Boolean(slot.isCorrect ?? slot.is_correct) === Boolean(app.is_correct) ? null : "O/X 가 앱과 다름" };
  }
  const slot = (web.items ?? []).find((it) => String(it.key) === key);
  const app = (q.items ?? []).find((it) => String(it.key) === key);
  if (!slot || !app) return { problem: "선지가 없음" };
  if (!sameText(slot.text, app.text)) return { problem: "선지 글이 앱과 다름" };
  // 전항정답 문항은 두 쪽 모두 O/X 를 비운다(앱은 칸이 없거나 null)
  return { slot, app, problem: (slot.answer ?? null) === (app.answer ?? null) ? null : "O/X 가 앱과 다름" };
}

// ── 맞추기 ────────────────────────────────────────────────────────────────
const OUT = path.join(HOME, "public", "explanation-history");
const writes = new Map();
const histories = new Map();
const rows = [];
const skipped = [];
const unlike = [];
/** 원래 줄 모양을 지키지 못하고 보통 꼴로 다시 적은 문항 */
const reshaped = [];

for (const [app, [name, dir, track, dayKey]] of Object.entries(APPS)) {
  const ledgerFile = path.join(roots[app], "src", "data", "explanationHistory.json");
  if (!existsSync(ledgerFile)) {
    rows.push({ 앱: name, 기록: "앱 작업본 없음" });
    continue;
  }
  const ledger = readJson(ledgerFile);
  const questions = loadAppQuestions(roots[app]);
  const law = loadLawVersions(roots[app]);
  const row = { 앱: name, 기록: Object.keys(ledger.entries).length, 실음: 0, 새로바꿈: 0, 어느버전과도다름: 0, 근거링크: 0, 건너뜀: 0 };
  const skip = (id, why) => {
    row.건너뜀 += 1;
    skipped.push(`${name} ${id}: ${why}`);
  };

  const files = readdirSync(path.join(HOME, "src", "data", dir))
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const file = path.join(HOME, "src", "data", dir, f);
      const source = readFileSync(file, "utf8");
      const data = JSON.parse(source);
      const exams = examsOf(data);
      if (!exams.some((e) => Array.isArray(e?.items))) return null;
      const subject = f.replace(/\.json$/, "");
      return { file, source, data, subject, exams, changed: new Set(), history: new Map() };
    })
    .filter(Boolean);
  /** 앱 문항 id → 홈페이지 문항. 공인중개사는 홈페이지 문항에 id 가 없어 과목·연도·번호로 잇는다. */
  const webById = new Map();
  for (const f of files) {
    for (const web of f.exams) {
      const appId = web.id ?? `${RE_SUBJECTS[f.subject]}-${web.year}-Q${web.questionNo}`;
      if (webById.has(appId)) throw new Error(`홈페이지 문항 id 가 겹친다: ${appId}`);
      webById.set(appId, { web, f, historyId: web.id ?? `${f.subject}-${web.year}-${web.questionNo}` });
    }
  }

  for (const [id, versions] of Object.entries(ledger.entries)) {
    const cut = id.lastIndexOf("::");
    const [examId, key] = [id.slice(0, cut), id.slice(cut + 2)];
    const hit = webById.get(examId);
    const q = questions.get(examId);
    if (!versions?.length) continue;
    if (!hit) { skip(id, "홈페이지에 없는 문항"); continue; }
    if (!q) { skip(id, "앱 문항 파일에서 찾지 못함"); continue; }
    const { slot, app: source, problem } = findSlot(hit.web, q, key);
    if (problem) { skip(id, problem); continue; }
    const latest = versions.at(-1);
    if (squash(source.explanation) !== squash(latest.after)) { skip(id, "앱의 지금 해설과 기록의 마지막 글이 다름"); continue; }

    const before = JSON.stringify(slot);
    const known = [versions[0].before, ...versions.map((v) => v.after)].map(squash);
    if (!known.includes(squash(slot.explanation))) {
      row.어느버전과도다름 += 1;
      unlike.push({ id: `${name} ${id}`, web: slot.explanation, v1: versions[0].before, latest: latest.after });
    }
    if (squash(slot.explanation) !== squash(latest.after)) row.새로바꿈 += 1;
    slot.explanation = latest.after;
    slot.explanationVersion = latest.v;
    // 근거 링크(sources)는 앱이 그 해설에 지금 달아 둔 것으로 맞춘다. 앱에 없으면 옛 해설의 것이라 걷는다.
    if ("sources" in slot && key !== "@short") {
      if (source.sources?.length) slot.sources = source.sources;
      else delete slot.sources;
    }
    if (JSON.stringify(slot) !== before) hit.f.changed.add(hit.web);
    if (syncLawVersions(hit.web, q, dayKey, law)) {
      row.근거링크 += 1;
      hit.f.changed.add(hit.web);
    }
    hit.f.history.set(`${hit.historyId}::${key}`, [
      { v: 1, at: ledger.added?.[id] ?? ledger.since, text: versions[0].before },
      ...versions.map(({ v, at, after, kind, reason, basis, url }) => ({ v, at, text: after, kind, reason, basis, ...(url ? { url } : {}) })),
    ]);
    row.실음 += 1;
  }

  for (const f of files) {
    if (f.changed.size) writes.set(f.file, serializeLike(f.source, JSON.parse(f.source), [...f.changed], f.data));
    if (f.history.size) histories.set(`${track}-${f.subject}`, f.history);
  }
  rows.push(row);
}

// ── 기록 파일 ─────────────────────────────────────────────────────────────
const idPrefix = (id) => id.match(/^(.+?)-\d+-/)?.[1];
const oldNames = existsSync(OUT) ? readdirSync(OUT).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.slice(0, -5)) : [];
const index = new Map();
const owner = new Map();
for (const name of [...new Set([...oldNames, ...histories.keys()])].sort()) {
  const file = path.join(OUT, `${name}.json`);
  const merged = new Map(existsSync(file) ? Object.entries(readJson(file)) : []);
  for (const [id, versions] of histories.get(name) ?? []) merged.set(id, versions);
  const ids = [...merged.keys()].sort();
  for (const id of ids) {
    if (owner.has(id)) throw new Error(`기록 열쇠가 겹친다: ${id} (${owner.get(id)}, ${name})`);
    owner.set(id, name);
    const prefix = idPrefix(id);
    if (!prefix) throw new Error(`문항 id 앞머리를 읽을 수 없다: ${id}`);
    if (!index.has(prefix)) index.set(prefix, new Set());
    index.get(prefix).add(name);
  }
  // 선지 하나를 한 줄에 — 나중에 한 줄만 달라지게
  writes.set(file, `{\n${ids.map((id) => `${JSON.stringify(id)}:${JSON.stringify(merged.get(id))}`).join(",\n")}\n}\n`);
}
writes.set(path.join(OUT, "index.json"), `${JSON.stringify(Object.fromEntries([...index].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, [...v]])), null, 1)}\n`);

let written = 0;
for (const [file, text] of writes) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
  written += 1;
  if (DRY) continue;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

console.table(rows);
console.log(`어느 버전과도 달랐던 선지 ${unlike.length}개(선지 글·O/X 가 같아 마지막 글로 바꿈), 건너뛴 선지 ${skipped.length}개`);
for (const line of LIST ? skipped : skipped.slice(0, 20)) console.log(`  건너뜀 ${line}`);
if (reshaped.length) console.log(`줄 모양을 새로 적은 문항 ${reshaped.length}개: ${reshaped.join(", ")}`);
if (LIST) for (const u of unlike) console.log(`  달랐음 ${JSON.stringify(u)}`);
console.log(DRY ? `(--dry) 쓰지 않았다. 달라질 파일 ${written}개` : `쓴 파일 ${written}개`);
