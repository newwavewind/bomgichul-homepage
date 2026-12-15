// 행정사·감정평가사·손해평가사 패턴 기본서를 홈페이지 꼴(data/pattern-books/<site>--<과목>.json.gz)로 옮긴다.
// 세 앱은 기본서를 JSON 편 파일로 두지 않고, 셀 학습 원고(src/data/cellStudy/<과목>.js)를 화면에서 그 자리에서 엮는다.
// 그래서 앱 모듈(기본서 엮기·함정·머리말·용어·근거·잠금)을 vite 로 그대로 불러 같은 결과를 만든 뒤 홈페이지 칸에 옮겨 담는다.
// 앱 사본은 읽기만 한다. 기존 site 도구(standard·related·history)는 건드리지 않는다.
//
//   node scripts/import-pattern-books-cells.mjs haengjeongsa ~/bomgichul-work/cs-hjs
//   node scripts/import-pattern-books-cells.mjs gamjeong ~/bomgichul-work/cs-gamjeong
//   node scripts/import-pattern-books-cells.mjs sonhae ~/bomgichul-work/cs-sonhae
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const text = value => ['string', 'number'].includes(typeof value) ? String(value).trim() : '';
const isWeb = url => /^https?:\/\//u.test(text(url));
const signs = '①②③④⑤';
const mark = (choice, index) => choice.label ?? signs[Number(choice.no ?? choice.key) - 1] ?? signs[index];
const examTitle = exam => `${exam.year}년 ${exam.source_code} ${exam.question_no}번`;
const examChoices = exam => exam.combo_choices?.length ? exam.combo_choices : (exam.items ?? []);

const sites = {
  haengjeongsa: {
    examTitle: '행정사', subtitle: '행정사 1차 · 2017~2026 기출', kind: 'cells',
    subjects: ['minbeop', 'haengjeongbeop', 'haengjeonghak'],
  },
  gamjeong: {
    examTitle: '감정평가사', subtitle: '감정평가사 1차 · 2017~2026 기출', kind: 'cells',
    subjects: ['minbeop', 'gyeongje', 'budongsan', 'beopgyu', 'hoegye'],
  },
  sonhae: {
    examTitle: '손해평가사', subtitle: '손해평가사 1차', kind: 'study',
    subjects: ['sangbeop', 'nongeoeop', 'nonghak'],
  },
};

async function withApp(repo, loadModules) {
  const appRequire = createRequire(join(repo, 'package.json'));
  const { createServer } = appRequire('vite');
  const server = await createServer({
    root: repo, configFile: false, logLevel: 'error',
    cacheDir: join(root, '.next', 'pattern-import-cells-vite'),
    appType: 'custom', optimizeDeps: { disabled: true },
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
  });
  try {
    return await loadModules(file => server.ssrLoadModule('/' + file));
  } finally {
    await server.close();
  }
}

/** 앱 ExamExample 이 정답·해설에 적는 줄: 쉬운해설 머리 한 줄 + 고른 선지(근거 선지와 정답) 해설 */
function choiceExplanation(exam, keys, answers, easy) {
  const reviewed = (exam.items ?? []).filter(item => keys.includes(String(item.key)) || answers.includes(Number(item.key)));
  const items = (reviewed.length ? reviewed : exam.items ?? []).filter(item => text(item.explanation));
  return [text(easy?.intro), ...items.map((item, index) => `${mark(item, index)} ${text(item.explanation)}`)]
    .filter(Boolean).join('\n');
}

function materialText(exam) {
  const lines = [...(exam.material_lines ?? []).map(text)];
  for (const block of exam.material_content ?? []) {
    if (block?.t === 'table') lines.push(...(block.rows ?? []).map(row => row.map(text).join(' | ')));
    else if (text(block?.text)) lines.push(text(block.text));
  }
  if (exam.combo_choices?.length) lines.push(...(exam.items ?? []).map((item, index) => `${mark(item, index)} ${text(item.text)}`));
  return lines.filter(Boolean).join('\n');
}

function webImages(web, label) {
  const src = web?.material?.image;
  if (typeof src !== 'string' || !src.startsWith('/') || !existsSync(join(root, 'public', decodeURIComponent(src)))) return undefined;
  return [{ src, alt: text(web.material.alt) || `${label} 기출 자료` }];
}

function referenceMaker({ site, subjectId, exams, webExams, locked, grade, easyFor }) {
  const webById = new Map(webExams.map(exam => [exam.id, exam]));
  const webByPlace = new Map(webExams.map(exam => [`${exam.year}/${exam.sourceCode}/${exam.questionNo}`, exam]));
  return (id, explanationFor) => {
    const exam = exams.get(id);
    if (!exam) throw new Error(`${site}/${subjectId}: 앱 문항이 없다 ${id}`);
    const web = webById.get(id) ?? webByPlace.get(`${exam.year}/${exam.source_code}/${exam.question_no}`);
    const label = examTitle(exam);
    const href = web && ['', site, 'exam', subjectId, web.year, encodeURIComponent(web.sourceCode), web.questionNo].join('/');
    const choices = examChoices(exam).map(choice => text(choice.text));
    const material = materialText(exam);
    const images = webImages(web, label);
    const explanation = explanationFor(exam, grade.getCorrectChoiceNos(exam), easyFor(exam));
    const answer = text(grade.formatCorrectChoiceLabel(exam));
    return {
      id, label, ...(href && { href }), ...(text(exam.stem) && { stem: text(exam.stem) }),
      ...(material && { material }), ...(images && { images }),
      ...(choices.some(Boolean) && { choices }), ...(answer && { answer }), ...(explanation && { explanation }),
      ...(locked.has(id) && { proOnly: true }),
    };
  };
}

/** 앱 Statement 처럼 문장마다 번호. 홈페이지 칸은 한 문단이라 줄로 나눈다. */
function statementText(statements) {
  const list = statements.map(text).filter(Boolean);
  return list.length > 1 ? list.map((statement, index) => `${index + 1}. ${statement}`).join('\n') : list[0] ?? '';
}

function tableVisual(title, headers, rows) {
  return rows.length ? { type: 'table', ...(text(title) && { title: text(title) }), headers: headers.map(text), rows: rows.map(row => row.map(text)) } : null;
}

const won = value => `${Number(value).toLocaleString('ko-KR')}원`;

/** 감정평가사 회계학 「기출 거래의 분개와 장부」(TransactionCases): 분개·시산표는 표로, 범위·설명은 핵심 개념 문단으로 */
function accountingCase({ exam, example }, ledgerFromJournal) {
  const head = `${examTitle(exam)} · ${text(example.title)}`;
  const visuals = [];
  if (example.journal) {
    visuals.push(tableVisual(`${head} · 분개`, ['거래', '차변', '대변'], example.journal.map(entry => [
      entry.label, entry.debit.map(([account, amount]) => `${account} ${won(amount)}`).join('\n'),
      entry.credit.map(([account, amount]) => `${account} ${won(amount)}`).join('\n'),
    ])));
    const { trial } = ledgerFromJournal(example.journal);
    const sum = side => trial.reduce((total, row) => total + row[side], 0);
    visuals.push(tableVisual(`${head} · 잔액시산표(예시 거래만 반영)`, ['계정과목', '차변잔액', '대변잔액'], [
      ...trial.map(row => [row.title, row.debit ? won(row.debit) : '—', row.credit ? won(row.credit) : '—']),
      ['합계', won(sum('debit')), won(sum('credit'))],
    ]));
  }
  if (example.treatment) visuals.push(tableVisual(`${head} · 계정 처리`, ['구분', '처리'], example.treatment));
  const paragraph = [head, text(example.scope), text(example.reason), text(example.note)].filter(Boolean).join('\n');
  return { visuals: visuals.filter(Boolean), paragraph };
}

/** 감정평가사 함정(BookPatternDetails): 문항이 하나면 쉬운해설 함정, 아니면 앱 patternTrapSource 가 고른 선지 */
function gamjeongTrap(pattern, explanations, exams, isLocked, trapApi) {
  const pitfall = pattern.references.map(ref => exams.get(ref.id)).filter(Boolean).length === 1 ? text(explanations[0]?.pitfall) : '';
  if (pitfall) return pitfall;
  const trap = trapApi.patternTrapSource(pattern, exams, isLocked);
  if (!trap || trap.locked) return '';
  const block = (item, label) => [
    `${examTitle(trap.exam)} ${mark(item)}${label ? ` · ${label}` : ''}`, text(item.text),
    ...trapApi.trapChoiceMaterial(trap.exam, item).map(text), text(item.explanation),
  ].filter(Boolean).join('\n');
  return [
    trap.distractor && block(trap.distractor, '오답 선택지'),
    block(trap.item, trap.isWrongChoice ? undefined : '판단 기준'),
    ...trap.extra.map(item => block(item, '복수정답')),
  ].filter(Boolean).join('\n\n');
}

function termFromApp(term) {
  const basis = typeof term.basis === 'string' ? text(term.basis) : '';
  return {
    label: term.term, ...(text(term.hanja) && { hanja: text(term.hanja) }),
    ...(text(term.def) && { description: text(term.def) }), ...(basis && { tip: `근거: ${basis}` }),
  };
}

async function importCells(site, repo, config) {
  return withApp(repo, async module => {
    const [{ getSubject }, { loadExamsForSubject }, { loadCellStudy }, { buildSubjectPatternBook }, { subjectPreface },
      { explTermsFor }, easyApi, grade, { lawSourceLinks }, access, premium] = await Promise.all([
      module('src/subjects/registry.js'), module('src/data/subjectDataLoader.js'), module('src/data/cellStudy/index.js'),
      module('src/data/patternBook/subjectBooks.js'), module('src/data/patternBook/subjectPreface.js'),
      module('src/data/explTermsIndex.js'), module('src/data/easyExplanations.js'),
      module('src/data/pastExamGrade.js'), module('src/utils/lawSourceLinks.js'),
      module('src/subjects/subjectPremiumAccess.js'), module('src/subjects/subjectPremium.js'),
    ]);
    const gamjeong = site === 'gamjeong';
    const [trapApi, cases, standards, ledger] = gamjeong ? await Promise.all([
      module('src/data/patternBook/patternTraps.js'), module('src/data/patternBook/accountingCases.js'),
      module('src/data/patternBook/standardSources.js'), module('src/data/patternBook/ledger.js'),
    ]) : [];
    const offers = (await readJson(join(root, 'src/lib/pc-access/app-offers.json'))).find(app => app.site === site).subjects;
    const books = [];
    for (const subjectId of config.subjects) {
      const subject = getSubject(subjectId);
      const list = await loadExamsForSubject(subjectId);
      await easyApi.ensureEasyExplanationsForSubject(subjectId);
      const exams = new Map(list.map(exam => [exam.id, exam]));
      const sourceLabel = premium.resolveSubjectSourceLabel(subjectId, null);
      const locked = new Set(list.filter(exam => !access.isSubjectExamAccessible(subjectId, sourceLabel, exam, list, false)).map(exam => exam.id));
      const isLocked = exam => locked.has(exam.id);
      const appBook = buildSubjectPatternBook(await loadCellStudy(subject.label), exams);
      const web = await readJson(join(root, 'src/data', site, subjectId + '.json'));
      const reference = referenceMaker({
        site, subjectId, exams, webExams: web.exams, locked, grade, easyFor: easyApi.getEasyExplanation,
      });

      const volumes = appBook.parts.map((part, volumeIndex) => {
        // 홈페이지는 제1편만 누구나 연다(content.ts isFreePatternVolume). 그 편에서는 앱의 무료 사용자 화면과 같게 잠긴 문항을 가린다.
        const isFree = volumeIndex === 0;
        const lockedHere = isFree ? isLocked : () => false;
        const sections = part.chapters.flatMap(chapter => chapter.sections).map(section => {
          const { overview } = section;
          const rules = section.patterns.map(pattern => {
            const refExams = pattern.references.map(ref => exams.get(ref.id)).filter(Boolean);
            const explanations = refExams.map(easyApi.getEasyExplanation);
            const terms = [];
            const seen = new Set();
            const joined = pattern.cells.map(cell => cell.statement + ' ' + cell.explanation).join(' ');
            for (const cell of pattern.cells) {
              for (const [id, item] of cell.refs) {
                for (const term of explTermsFor(id, item)) {
                  if (term.term && term.def && joined.includes(term.term) && !seen.has(term.term)) {
                    seen.add(term.term);
                    terms.push(term);
                  }
                }
              }
            }
            terms.sort((a, b) => Number(pattern.title.includes(b.term)) - Number(pattern.title.includes(a.term))
              || b.term.length - a.term.length);
            const highlight = pattern.cells.map(cell => terms.find(term => cell.statement.includes(term.term))?.term).find(Boolean);

            // 근거 칩(SubjectPatternDetails patternSources): 셀 근거 → (행정사) 근거 선지의 근거 → 없으면 첫 쉬운해설 근거
            const sources = new Map();
            const add = (source, note) => {
              const link = lawSourceLinks([source])[0];
              if (link && (gamjeong || !sources.has(link.label))) {
                sources.set(link.label, { label: link.label, ...(isWeb(link.url) && { href: link.url }), ...(!gamjeong && text(note) && { body: text(note) }) });
              }
            };
            for (const cell of pattern.cells) {
              for (const source of cell.sources) add(source, cell.explanation);
              if (gamjeong) continue;
              for (const [id, key] of cell.refs) {
                const selected = exams.get(id)?.items?.find(item => String(item.key) === String(key));
                for (const source of selected?.sources ?? []) add(source, selected.explanation);
              }
            }
            for (const explanation of sources.size ? [] : explanations.slice(0, 1)) {
              for (const source of explanation?.sources ?? []) {
                if (source.type === 'law' && source.title) add({ type: 'law', name: source.title, article: source.locator?.match(/제\s*\d+\s*조(?:의\d+)?/u)?.[0] });
                if (source.type === 'case' && source.locator) add({ type: 'case', court: source.title, number: source.locator });
                if (isWeb(source.url) && source.title && !['law', 'case'].includes(source.type)) sources.set(source.title, { label: source.title, href: source.url });
              }
            }
            const concept = pattern.cells.map(cell => text(cell.explanation)).filter(Boolean);
            const visuals = [];
            if (gamjeong && subjectId === 'hoegye') {
              for (const source of standards.standardSources(section.id, pattern.title)) {
                sources.set(source.label, { label: source.label, ...(isWeb(source.url) && { href: source.url }), ...(text(source.note) && { body: text(source.note) }) });
              }
              for (const exam of refExams) {
                for (const example of cases.accountingCases[exam.id] ?? []) {
                  if (example.section !== section.id || example.pattern !== pattern.title || lockedHere(exam)) continue;
                  const converted = accountingCase({ exam, example }, ledger.ledgerFromJournal);
                  visuals.push(...converted.visuals);
                  concept.push(converted.paragraph);
                  for (const source of example.sources ?? []) {
                    sources.set(source.label, { label: source.label, ...(isWeb(source.url) && { href: source.url }), ...(text(source.note) && { body: text(source.note) }) });
                  }
                }
              }
            }
            const trap = gamjeong ? gamjeongTrap(pattern, explanations, exams, lockedHere, trapApi) : text(pattern.trap);
            const references = pattern.references.filter(ref => exams.has(ref.id)).map(ref =>
              reference(ref.id, (exam, answers, easy) => choiceExplanation(exam, ref.items, answers, easy)));
            return {
              id: `${section.id}-p${pattern.number}`, number: pattern.number, title: text(pattern.title),
              statement: statementText(pattern.cells.map(cell => cell.statement)),
              ...(highlight && { highlight }), ...(trap && { trap }), concept,
              ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
              ...(sources.size && { sources: [...sources.values()] }),
              ...(references.length && { references }), occurrenceCount: references.length,
              ...(terms.length && { terms: terms.slice(0, 5).map(termFromApp) }),
            };
          });
          return {
            id: section.id, title: text(section.title),
            intro: overview?.[0] ? [text(overview[0])] : [], examFocus: overview?.[1] ? [text(overview[1])] : [],
            rules,
          };
        });
        return { id: `part-${part.number}`, title: text(part.title), sections };
      });
      const years = list.map(exam => exam.year);
      books.push({
        site, id: subjectId, title: appBook.title, examTitle: config.examTitle,
        source: `${Math.min(...years)}~${Math.max(...years)}`, subtitle: config.subtitle,
        preface: subjectPreface(appBook, exams),
        offerIds: offers.filter(offer => offer.subjectId === subjectId).map(offer => offer.id),
        volumes,
      });
    }
    return books;
  });
}

async function importStudy(site, repo, config) {
  return withApp(repo, async module => {
    const [{ getSubject }, { loadExamsForSubject }, { loadPatternBook }, { resolvePatternSources }, grade, easyApi, access, premium] = await Promise.all([
      module('src/subjects/registry.js'), module('src/data/subjectDataLoader.js'), module('src/data/patternBook/studyBook.js'),
      module('src/data/patternBook/patternAuthorities.js'), module('src/data/pastExamGrade.js'), module('src/data/easyExplanations.js'),
      module('src/subjects/subjectPremiumAccess.js'), module('src/subjects/subjectPremium.js'),
    ]);
    const offers = (await readJson(join(root, 'src/lib/pc-access/app-offers.json'))).find(app => app.site === site).subjects;
    const dropped = { pdf: 0, versions: 0, sectionComparisonLinks: 0 };
    // 근거(Sources): 법령은 현행 조문 주소, 문항 PDF 는 앱 안 파일이라 홈페이지에서 열 수 없어 뺀다.
    const sourceList = (raw, years) => resolvePatternSources(raw, undefined, years).flatMap(source => {
      if (source.pdf || !isWeb(source.url)) {
        if (source.pdf) dropped.pdf += 1;
        if (!text(source.note) && !source.lines?.length) return [];
      }
      if (source.versions?.length) dropped.versions += 1;
      const body = [text(source.subtitle), text(source.sourceTitle), text(source.note), ...(source.lines ?? []).map(text),
        source.effectiveDate ? `시행 ${source.effectiveDate}` : ''].filter(Boolean).join('\n');
      return [{ label: source.label, ...(isWeb(source.url) && !source.pdf && { href: source.url }), ...(body && { body }) }];
    });
    const books = [];
    for (const subjectId of config.subjects) {
      const subject = getSubject(subjectId);
      const list = await loadExamsForSubject(subjectId);
      await easyApi.ensureEasyExplanationsForSubject(subjectId);
      const exams = new Map(list.map(exam => [exam.id, exam]));
      const sourceLabel = premium.resolveSubjectSourceLabel(subjectId, null);
      const locked = new Set(list.filter(exam => !access.isSubjectExamAccessible(subjectId, sourceLabel, exam, list, false)).map(exam => exam.id));
      const appBook = await loadPatternBook(subject, exams);
      const web = await readJson(join(root, 'src/data', site, subjectId + '.json'));
      const reference = referenceMaker({ site, subjectId, exams, webExams: web.exams, locked, grade, easyFor: () => null });
      const comparisonVisual = comparison => comparison && tableVisual(comparison.title, comparison.columns, comparison.rows);

      const volumes = appBook.parts.map(part => ({
        id: `part-${part.number}`, title: text(part.title),
        sections: part.chapters.flatMap(chapter => chapter.sections).map(section => {
          if (section.comparison?.source) dropped.sectionComparisonLinks += 1;
          const sectionVisual = comparisonVisual(section.comparison);
          return {
            id: section.id, title: text(section.title),
            intro: section.overview?.[0] ? [text(section.overview[0])] : [],
            examFocus: section.overview?.[1] ? [text(section.overview[1])] : [],
            ...(sectionVisual && { visual: sectionVisual }),
            rules: section.patterns.map(pattern => {
              const years = pattern.references.map(ref => Number(ref.id.split('-')[1]));
              const highlight = pattern.statements.map((statement, index) => {
                const keyword = pattern.keywords[index];
                return keyword && statement.includes(keyword) ? keyword : '';
              }).find(Boolean);
              const visuals = [
                pattern.example && { type: 'flow', title: '예시', steps: [
                  { label: '사례', text: text(pattern.example[0]) }, { label: '판단', text: text(pattern.example[1]) },
                ] },
                comparisonVisual(pattern.comparison),
              ].filter(Boolean);
              const sources = sourceList([...pattern.sources, ...(pattern.comparison?.source ? [pattern.comparison.source] : [])], years);
              const terms = (pattern.terms ?? []).map(term => {
                const termSources = sourceList(term.sources, years);
                return {
                  label: term.term, ...(text(term.hanja) && { hanja: text(term.hanja) }),
                  ...(text(term.def) && { description: text(term.def) }),
                  ...(text(term.related) && { tip: `함께 볼 용어: ${text(term.related)}` }),
                  ...(termSources.length && { sources: termSources }),
                };
              });
              const references = pattern.references.map(ref =>
                reference(ref.id, () => [text(ref.item), text(ref.reading)].filter(Boolean).join(' ')));
              return {
                id: `${section.id}-p${pattern.number}`, number: pattern.number, title: text(pattern.title),
                statement: statementText(pattern.statements), ...(highlight && { highlight }),
                ...(text(pattern.trap) && { trap: text(pattern.trap) }), concept: pattern.concepts.map(text).filter(Boolean),
                ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
                ...(sources.length && { sources }), ...(references.length && { references }),
                occurrenceCount: references.length, ...(terms.length && { terms }),
                appStars: pattern.stars,
              };
            }),
          };
        }),
      }));
      // 앱 별은 「서로 다른 연도 수」, 홈페이지 별은 출제 문항 수다. 어긋나는 패턴 수를 세어 알린다.
      const rules = volumes.flatMap(volume => volume.sections.flatMap(section => section.rules));
      const starGap = rules.filter(rule => Math.min(3, rule.occurrenceCount) !== rule.appStars).length;
      for (const rule of rules) delete rule.appStars;
      const years = list.map(exam => exam.year);
      books.push({
        site, id: subjectId, title: appBook.title, examTitle: config.examTitle,
        source: `${Math.min(...years)}~${Math.max(...years)}`, subtitle: config.subtitle,
        preface: appBook.preface,
        offerIds: offers.filter(offer => offer.subjectId === subjectId).map(offer => offer.id),
        volumes, starGap,
      });
    }
    console.log({ dropped });
    return books;
  });
}

async function writeBook({ starGap, ...book }) {
  if (!book.offerIds.length) throw new Error(`${book.site}/${book.id}: PC 상품이 없다`);
  const dir = join(root, 'data/pattern-books');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${book.site}--${book.id}.json.gz`), gzipSync(JSON.stringify(book) + '\n'));
  const sections = book.volumes.flatMap(volume => volume.sections);
  const rules = sections.flatMap(section => section.rules);
  const examIds = new Set(rules.flatMap(rule => (rule.references ?? []).map(ref => ref.id)));
  console.log(`${book.site}/${book.id} ${book.title}: ${book.volumes.length}편 ${sections.length}절 ${rules.length}패턴 기출 ${examIds.size}문항`
    + ` · 제1편 ${book.volumes[0].title}(${book.volumes[0].sections.length}절)` + (starGap ? ` · 별 어긋남 ${starGap}` : ''));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [site, repo] = process.argv.slice(2);
  const config = sites[site];
  if (!config || !repo) {
    console.error('Usage: node scripts/import-pattern-books-cells.mjs haengjeongsa|gamjeong|sonhae /path/to/app');
    process.exitCode = 2;
  } else {
    const books = await (config.kind === 'cells' ? importCells : importStudy)(site, resolve(repo), config);
    for (const book of books) await writeBook(book);
  }
}
