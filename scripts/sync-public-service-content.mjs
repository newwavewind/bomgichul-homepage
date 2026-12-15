import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

const sourceRoot = process.env.PUBLIC_SERVICE_APP_PATH || "/Users/newsang/ox-admin-quiz-app";
const outputRoot = path.resolve("src/data/public-service");
const examRoot = path.join(sourceRoot, "src/data/exam");
const conceptRoot = path.join(sourceRoot, "src/data/concepts");
const taxonomyRoot = path.join(sourceRoot, "data");

/**
 * 지문의 taxonomy_unit_id 가 어느 단원인지는 앱의 taxonomy 레지스트리에만 있다.
 * 이 표가 없으면 홈페이지에서 unit_id 는 뜻 없는 문자열이라 개념과 이어지지 않는다.
 * (앱 `src/data/taxonomyRegistry.js` 의 과목 → 파일 대응을 그대로 따른다)
 */
const taxonomyFileBySubject = {
  hangjunghak: "taxonomy.json",
  haengjeongbeop: "taxonomy-행정법.json",
  gwansebeop: "taxonomy-관세법.json",
  hyeongbeop: "taxonomy-형법.json",
  hyeongso: "taxonomy-형사소송법.json",
  hyeongsogaeron: "taxonomy-형사소송법.json",
  gyojeonghak: "taxonomy-교정학개론.json",
  gyoyukhak: "taxonomy-교육학개론.json",
  gukjebeop: "taxonomy-국제법개론.json",
  sebeop: "taxonomy-세법개론.json",
  jibangsebeop: "taxonomy-지방세법.json",
  nodongbeop: "taxonomy-노동법개론.json",
  bokji: "taxonomy-사회복지학개론.json",
  sobang: "taxonomy-소방학개론.json",
  sobangbeop: "taxonomy-소방관계법규.json",
  hoegyehak: "taxonomy-회계학.json",
  hoegyewonri: "taxonomy-회계원리.json",
};

async function readTaxonomyUnits(subjectId) {
  const file = taxonomyFileBySubject[subjectId];
  if (!file) return [];
  let raw;
  try {
    raw = await readFile(path.join(taxonomyRoot, file), "utf8");
  } catch {
    return [];
  }
  return (JSON.parse(raw).units ?? [])
    .filter((unit) => unit.unit_id && unit.category && unit.subcategory)
    .map((unit) => ({
      unitId: unit.unit_id,
      category: unit.category,
      subcategory: unit.subcategory,
    }));
}

const subjects = [
  { id: "hangjunghak", label: "행정학개론", sourceSubject: null, conceptFile: "hangjunghak.js", track: "일반행정" },
  { id: "haengjeongbeop", label: "행정법총론", sourceSubject: "행정법", conceptFile: "haengjeongbeop.js", track: "일반행정" },
  { id: "gwansebeop", label: "관세법개론", sourceSubject: "관세법", conceptFile: "gwansebeop.js", track: "관세직" },
  { id: "sebeop", label: "세법개론", sourceSubject: "세법", conceptFile: "sebeop.js", track: "세무직" },
  { id: "hoegyehak", label: "회계학", sourceSubject: "회계학", conceptFile: "hoegyehak.js", track: "세무·관세직" },
  { id: "hyeongbeop", label: "형법", sourceSubject: "형법", conceptFile: "hyeongbeop.js", track: "검찰·교정직" },
  { id: "hyeongso", label: "형사소송법", sourceSubject: "형사소송법", conceptFile: "hyeongso.js", track: "검찰직" },
  { id: "hyeongsogaeron", label: "형사소송법개론", sourceSubject: "형사소송법개론", conceptFile: "hyeongsogaeron.js", track: "교정직" },
  { id: "gyojeonghak", label: "교정학개론", sourceSubject: "교정학", conceptFile: "gyojeonghak.js", track: "교정직" },
  { id: "gyoyukhak", label: "교육학개론", sourceSubject: "교육학", conceptFile: "gyoyukhak.js", track: "교육행정" },
  { id: "gukjebeop", label: "국제법개론", sourceSubject: "국제법", conceptFile: "gukjebeop.js", track: "출입국관리" },
  { id: "nodongbeop", label: "노동법개론", sourceSubject: "노동법", conceptFile: "nodongbeop.js", track: "고용노동" },
  { id: "bokji", label: "사회복지학개론", sourceSubject: "사회복지", conceptFile: "bokji.js", track: "사회복지" },
  { id: "hoegyewonri", label: "회계원리", sourceSubject: "회계원리", conceptFile: "hoegyewonri.js", track: "회계 계열" },
  // 11-09 이 목록에 지방세법이 없어서 manifest 를 다시 쓰며 지방세법 카드가 허브에서 사라졌다(12-10 검수).
  { id: "jibangsebeop", label: "지방세법", sourceSubject: "지방세법", conceptFile: "jibangsebeop.js", track: "지방세무직" },
  // 소방학개론·소방관계법규는 소방공무원 트랙(src/data/firefighter)으로 옮겨 여기서 만들지 않는다.
];

/** 앱 reference_table / table → 홈페이지 ExamStructuredTable */
function toHomepageTable(question) {
  const rt = question.reference_table ?? question.table;
  if (!rt || typeof rt !== "object") return null;

  if (rt.layout === "policy_agenda_crosstab") {
    const colLabels = Array.isArray(rt.col_labels) ? rt.col_labels.map((label) => String(label ?? "")) : [];
    const corner = [rt.row_header, rt.col_header].filter(Boolean).join(" / ") || "구분";
    const rows = Array.isArray(rt.rows)
      ? rt.rows
          .filter((row) => row && typeof row === "object")
          .map((row) => [String(row.label ?? ""), ...(Array.isArray(row.cells) ? row.cells.map((cell) => String(cell ?? "")) : [])])
      : [];
    if (!rows.length) return null;
    return {
      headers: [corner, ...colLabels],
      rows,
      ...(Array.isArray(question.reference_table_notes) && question.reference_table_notes.length
        ? { notes: question.reference_table_notes.map(String) }
        : {}),
    };
  }

  if (rt.layout === "choice_rows" || Array.isArray(rt.headers) || Array.isArray(rt.rows)) {
    const headers = Array.isArray(rt.headers) ? rt.headers.map((header) => String(header ?? "")) : [];
    const rows = Array.isArray(rt.rows)
      ? rt.rows
          .filter((row) => Array.isArray(row))
          .map((row) => row.map((cell) => String(cell ?? "").replace(/\n/g, " ")))
      : [];
    if (!rows.length) return null;
    return {
      ...(headers.length ? { headers } : {}),
      rows,
      ...(Array.isArray(rt.notes) && rt.notes.length ? { notes: rt.notes.map(String) } : {}),
      ...(Array.isArray(question.reference_table_notes) && question.reference_table_notes.length
        ? { notes: question.reference_table_notes.map(String) }
        : {}),
    };
  }

  return null;
}

/** 앱 src/data/pastExamGrade.js getCorrectChoiceNos 와 같은 규칙 */
function correctChoiceList(question) {
  const summary = typeof question.explanation_summary === "string" ? question.explanation_summary : "";
  if (/전\s*항\s*정답|전\s*원\s*정답/.test(summary)) return [1, 2, 3, 4, 5];
  const list = Array.isArray(question.correct_choices) && question.correct_choices.length
    ? question.correct_choices
    : Array.isArray(question.correct_choice) ? question.correct_choice : [question.correct_choice];
  return list.map(Number).filter((n) => Number.isFinite(n));
}

function examMaterialFields(question) {
  const out = {};
  const table = toHomepageTable(question);
  if (table) out.table = table;
  if (typeof question.stem_tail === "string" && question.stem_tail.trim()) out.stemTail = question.stem_tail;
  if (Array.isArray(question.t_accounts) && question.t_accounts.length) out.tAccounts = question.t_accounts;
  if (Array.isArray(question.choice_headers) && question.choice_headers.length) {
    out.choiceHeaders = question.choice_headers;
  }
  if (question.figure) {
    out.material = {
      image: question.figure,
      ...(question.figure_first ? { figureFirst: true } : {}),
    };
  }
  return out;
}

const examFiles = (await readdir(examRoot)).filter((name) => name.endsWith(".json") && name !== "index.json");
const allExams = [];
for (const file of examFiles) {
  const questions = JSON.parse(await readFile(path.join(examRoot, file), "utf8"));
  allExams.push(...questions);
}

await mkdir(outputRoot, { recursive: true });
const manifest = [];

for (const subject of subjects) {
  const conceptPath = path.join(conceptRoot, subject.conceptFile);
  try {
    await readFile(conceptPath);
  } catch {
    console.warn(`건너뜀(개념 파일 없음): ${subject.label} (${subject.conceptFile})`);
    continue;
  }
  const moduleUrl = `${pathToFileURL(conceptPath).href}?sync=${Date.now()}`;
  const concepts = (await import(moduleUrl)).default;
  const exams = allExams
    .filter((question) => subject.sourceSubject ? question.subject === subject.sourceSubject : !question.subject)
    .sort((a, b) => b.year - a.year || a.source_code.localeCompare(b.source_code, "ko") || a.question_no - b.question_no)
    .map((question) => ({
      id: question.id,
      year: question.year,
      sourceCode: question.source_code,
      source: question.source,
      questionNo: question.question_no,
      stem: question.stem,
      // 「밑줄 친 …」 발문의 밑줄 자리(발문 글 기준) — 앱 exam.underlines
      ...(question.underlines?.length ? { underlines: question.underlines } : {}),
      questionType: question.question_type,
      correctChoice: question.correct_choice,
      // 복수정답·전항정답은 앱 채점기(getCorrectChoiceNos)와 같은 정답 목록을 함께 싣는다(행정학-2018-지방직-Q18 ①·③)
      ...(correctChoiceList(question).length > 1 ? { correctChoices: correctChoiceList(question) } : {}),
      category: question.category,
      subcategory: question.subcategory,
      explanationTopic: question.explanation_topic,
      explanationSummary: question.explanation_summary,
      items: question.items,
      comboChoices: question.combo_choices,
      ...examMaterialFields(question),
    }));

  const years = [...new Set(exams.map((question) => question.year))].sort((a, b) => b - a);
  const sources = [...new Set(exams.map((question) => question.sourceCode))].sort((a, b) => a.localeCompare(b, "ko"));
  const taxonomyUnits = await readTaxonomyUnits(subject.id);
  const payload = { subject: { ...subject, conceptFile: undefined, sourceSubject: undefined }, years, sources, concepts, exams, taxonomyUnits };
  await writeFile(path.join(outputRoot, `${subject.id}.json`), `${JSON.stringify(payload)}\n`);
  console.log(`${subject.label}: 개념 ${concepts.length}, 기출 ${exams.length}, taxonomy 단원 ${taxonomyUnits.length}`);
}

/*
 * manifest 는 위 목록이 아니라 src/data/public-service 에 실제로 있는 과목 파일에서 다시 센다.
 * - 목록에서 빠졌거나 개념 파일이 없어 건너뛴 과목도 파일이 있으면 허브 카드가 남는다.
 * - 다른 도구(sync-app-explanations 등)가 과목 파일만 고쳐도 다음에 이 스크립트를 돌리면 수가 맞는다.
 * 순서는 위 목록 순서, 목록에 없는 과목은 그 뒤에 이름순.
 */
const order = new Map(subjects.map((subject, index) => [subject.id, index]));
const subjectFiles = (await readdir(outputRoot))
  .filter((name) => name.endsWith(".json") && name !== "manifest.json")
  .map((name) => name.slice(0, -".json".length))
  .sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || a.localeCompare(b));
for (const id of subjectFiles) {
  const data = JSON.parse(await readFile(path.join(outputRoot, `${id}.json`), "utf8"));
  if (!order.has(id)) console.warn(`목록에 없는 과목 파일을 manifest 에 그대로 싣는다: ${id}`);
  manifest.push({
    ...data.subject,
    conceptCount: data.concepts.length,
    examCount: data.exams.length,
    years: data.years,
    sources: data.sources,
  });
}

await writeFile(path.join(outputRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`완료: ${manifest.length}과목`);
