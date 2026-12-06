import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createServer as createHttpServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const loadModule = (repo, file) => import(pathToFileURL(join(repo, file)).href);
const asArray = value => Array.isArray(value) ? value : value == null ? [] : [value];
const text = value => ['string', 'number'].includes(typeof value) ? String(value).trim() : '';
const unique = values => [...new Set(values.filter(Boolean))];
const paragraphs = value => asArray(value).flatMap(piece => text(piece).split(/\n\s*\n/u)).map(piece => piece.trim()).filter(Boolean);
const noMarkup = value => text(value).replaceAll('**', '');

export async function readStaticParts(repo, subjectId) {
  const dir = join(repo, 'src/data/patternBook', subjectId);
  const files = (await readdir(dir)).filter(file => file.endsWith('.json')).sort();
  const { pickPartFiles } = await loadModule(repo, 'src/data/patternBookCore.js');
  return pickPartFiles(await Promise.all(files.map(async file => ({
    path: file, data: await readJson(join(dir, file)),
  }))));
}

function sourceFrom(value, basisHref) {
  if (!value || typeof value !== 'object') return text(value) ? { label: text(value) } : null;
  const label = text(value.label) || [value.court, value.name, value.article, value.number ?? value.no].map(text).filter(Boolean).join(' ');
  const href = text(value.href ?? value.url ?? basisHref?.(value));
  const body = text(value.body ?? value.description ?? value.note);
  return label ? { label, ...(href && { href }), ...(body && { body }) } : null;
}

function table(title, columns, rows) {
  const labels = asArray(columns).map(text);
  const cells = asArray(rows).filter(Array.isArray).map(row => row.map(text));
  if (!labels.length || !cells.length) return null;
  const width = Math.max(labels.length, ...cells.map(row => row.length));
  const headers = labels.length === width - 1 ? ['구분', ...labels] : labels;
  return {
    type: 'table', ...(text(title) && { title: text(title) }),
    headers: Array.from({ length: width }, (_, index) => headers[index] ?? ''),
    rows: cells.map(row => Array.from({ length: width }, (_, index) => row[index] ?? '')),
  };
}

function visualFrom(value) {
  if (!value || typeof value !== 'object') return null;
  const { title } = value;
  const type = value.kind ?? value.type;
  if (type === 'flow' || type === 'timeline') {
    const steps = asArray(value.steps).map(step => ({ label: text(step.label), text: text(step.text) }))
      .filter(step => step.label || step.text);
    return steps.length ? { type, ...(title && { title }), steps } : null;
  }
  if (type === 'bars') {
    return table(title, ['항목', '값', '설명'],
      asArray(value.items).map(item => [item.label, text(item.value) + text(value.unit), item.note]));
  }
  return table(title, value.columns ?? value.headers ?? value.cols, value.rows);
}

function journalFrom(value) {
  const postings = items => asArray(items).map(entry => [text(entry.account), Number.isFinite(entry.amount)
    ? new Intl.NumberFormat('ko-KR').format(entry.amount) + '원'
    : text(entry.amount)].filter(Boolean).join(' ')).join('\n');
  return value && table(value.title, ['거래', '차변', '대변'],
    asArray(value.rows).map(row => [row.label, postings(row.debit), postings(row.credit)]));
}

function referenceLabel(ref) {
  const id = ref.split('#')[0];
  const civil = id.match(/^(.*?)-(20\d\d)-Q(\d+)$/u);
  if (civil) return `${civil[2]}년 ${civil[1]} ${civil[3]}번`;
  const other = id.match(/^(.*?)-(20\d\d)-(.+)-Q(\d+)$/u);
  const session = other && (other[3] === '5' ? '경찰간부' : /^\d$/u.test(other[3]) ? `${other[3]}차` : other[3]);
  return other ? `${other[2]}년 ${session} ${other[4]}번` : id;
}

function workedReference(worked) {
  if (!worked?.ref) return null;
  const explanation = text(worked.reason ?? worked.explanation ?? worked.text ?? worked.points?.join('\n'));
  const stem = text(worked.stem);
  const answer = text(worked.answer ?? worked.verdict);
  const choice = text(worked.choice);
  return {
    id: worked.ref, label: referenceLabel(worked.ref),
    ...(stem && { stem }), ...(answer && { answer }), ...(choice && { choices: [choice] }), ...(explanation && { explanation }),
  };
}

function referenceFrom(ref, context, referenceFor, worked) {
  const result = referenceFor?.(ref, context);
  const detail = workedReference(worked);
  return { id: ref, label: referenceLabel(ref), ...result, ...detail, ...(result?.label && { label: result.label }) };
}

function termFrom(value, termFor, basisHref) {
  const label = typeof value === 'string' ? value : text(value?.label ?? value?.name ?? value?.term);
  if (!label) return null;
  const actual = termFor?.(label) ?? value;
  const hanja = text(actual?.hanja);
  const description = text(actual?.description ?? actual?.definition ?? actual?.def ?? actual?.meaning ?? actual?.short ?? actual?.뜻);
  const tip = text(actual?.tip ?? actual?.note);
  const sources = asArray(actual?.sources ?? actual?.basis).map(item => sourceFrom(item, basisHref)).filter(Boolean);
  return { label, ...(hanja && { hanja }), ...(description && { description }), ...(tip && { tip }), ...(sources.length && { sources }) };
}

function normalizedPreface(preface) {
  if (!preface) return undefined;
  return {
    title: text(preface.subtitle ?? preface.title),
    intro: paragraphs(preface.intro ?? preface.lead),
    sections: asArray(preface.sections).map(section => ({
      title: text(section.title ?? section.h),
      paragraphs: paragraphs(section.paragraphs ?? section.p),
    })).filter(section => section.title && section.paragraphs.length),
  };
}

export function normalizeBook({
  site, id, title, examTitle, source, subtitle, offerIds, preface, parts, referenceFor, termFor, basisHref, ruleQuestionCount,
}) {
  let number = 0;
  const originalSectionIds = new Set(parts.flatMap(({ sections }) => sections.map(section => section.id)));
  const usedSectionIds = new Set();
  function sectionId(id, volumeId) {
    if (!usedSectionIds.has(id)) {
      usedSectionIds.add(id);
      return id;
    }
    const base = `${id}-${volumeId}`;
    let candidate = base;
    let suffix = 2;
    while (originalSectionIds.has(candidate) || usedSectionIds.has(candidate)) {
      candidate = `${base}-${suffix++}`;
    }
    usedSectionIds.add(candidate);
    return candidate;
  }
  const normalizeRule = (rule, section) => {
    const concept = unique([
      ...paragraphs(rule.explain ?? rule.concept),
      ...paragraphs(rule.reviewHint),
      ...paragraphs(rule.accountingExample?.premise),
      ...asArray(rule.visuals ?? rule.visual).flatMap(visual => paragraphs(visual?.note)),
      ...paragraphs(rule.journal?.note),
      ...asArray(rule.examAmendments).flatMap(item => paragraphs(item?.notice ?? item?.note)),
      ...paragraphs(rule.revision?.note),
    ]).filter(piece => noMarkup(piece) !== noMarkup(rule.statement));
    const worked = [rule.workedSource, ...asArray(rule.moreWorkedSources)].filter(item => item?.ref);
    const styles = worked.flatMap(item => [
      ...asArray(item.visuals).map(visualFrom), journalFrom(item.journal),
      ...asArray(item.accountingExample?.tables).map(visualFrom),
    ]);
    const visuals = [
      ...asArray(rule.visuals ?? rule.visual).map(visualFrom),
      journalFrom(rule.journal),
      ...asArray(rule.accountingExample?.tables).map(visualFrom), ...styles,
    ].filter(Boolean);
    const workedByRef = new Map([...asArray(rule.examStudies), ...worked].map(item => [item.ref, item]));
    const direct = unique(asArray(rule.sources).filter(ref => typeof ref === 'string'));
    const related = [...asArray(rule.relatedRefs ?? rule.relatedSources),
      ...asArray(rule.relatedWorkedCases).map(item => item.ref)].filter(ref => typeof ref === 'string');
    const references = unique([...direct, ...workedByRef.keys(), ...related]).map(ref => {
      const normalized = referenceFrom(ref, { rule, section }, referenceFor, workedByRef.get(ref));
      return related.includes(ref) && !direct.includes(ref) ? { ...normalized, related: true } : normalized;
    });
    const primaryReferenceId = rule.exampleRef ?? rule.workedSource?.ref ?? direct[0];
    const occurrenceCount = ruleQuestionCount?.(rule)
      ?? (direct.length ? new Set(direct.map(ref => ref.split('#')[0])).size : rule.count);
    const sources = asArray(rule.basis).map(item => sourceFrom(item, basisHref)).filter(Boolean);
    const terms = asArray(rule.links?.terms ?? rule.terms).map(item => termFrom(item, termFor, basisHref)).filter(Boolean);
    const trap = asArray(rule.traps ?? rule.trap).map(item => typeof item === 'string' ? item :
      [text(item.wrong), text(item.right)].filter(Boolean).join(' → ')).filter(Boolean).join('\n');
    const highlight = text(rule.highlight) || text(text(rule.statement).match(/\*\*(.+?)\*\*/u)?.[1]);
    return {
      id: rule.id, number: ++number, title: text(rule.title), statement: noMarkup(rule.statement),
      ...(highlight && { highlight }), ...(trap && { trap }), concept,
      ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
      ...(sources.length && { sources }), ...(references.length && { references }),
      ...(Number.isFinite(occurrenceCount) && { occurrenceCount }),
      ...(references.some(ref => ref.id === primaryReferenceId) && { primaryReferenceId }),
      ...(terms.length && { terms }),
    };
  };
  const volumes = parts.map(({ part, sections, contrasts, numbers }) => {
    const normalized = sections.map(section => {
      const visuals = asArray(section.visuals ?? section.visual).map(visualFrom).filter(Boolean);
      const examples = unique(asArray(section.examples).map(example =>
        typeof example === 'string' ? example : example?.ref ?? example?.examId ?? example?.id));
      const references = examples.map(ref => referenceFrom(ref, { section }, referenceFor));
      const background = paragraphs(section.background);
      const backgroundSources = asArray(section.backgroundSources).map(item => sourceFrom(item, basisHref)).filter(Boolean);
      return {
        id: sectionId(section.id, part.id), title: section.title, intro: paragraphs(section.introduction ?? section.intro),
        examFocus: paragraphs(section.examFocus ?? section.lead),
        ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
        ...(background.length && { background }), ...(backgroundSources.length && { backgroundSources }),
        ...(references.length && { references }),
        rules: (section.rules ?? []).map(rule => normalizeRule(rule, section)),
      };
    });
    const comparisonTables = asArray(contrasts).map(visualFrom).filter(Boolean);
    const numberRows = asArray(numbers).filter(item => text(item.label) && text(item.value));
    const numberTable = table('숫자 모음', ['항목', '숫자·기준', '근거'],
      numberRows.map(item => [item.label, item.value, sourceFrom(item.basis, basisHref)?.label]));
    const extras = [...comparisonTables, numberTable].filter(Boolean);
    if (extras.length) normalized.push({
      id: sectionId(`${part.id}-tables-and-numbers`, part.id), title: '대비표 · 숫자 모음', intro: [], examFocus: [],
      ...(extras.length === 1 ? { visual: extras[0] } : { visuals: extras }), rules: [],
    });
    return { id: part.id, title: part.title, sections: normalized };
  });
  return {
    site, id, title, examTitle, ...(source && { source }), ...(subtitle && { subtitle }),
    ...(preface && { preface: normalizedPreface(preface) }), offerIds, volumes,
  };
}

export async function writeBook(book, outputRoot = root) {
  const dir = join(outputRoot, 'data/pattern-books');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${book.site}--${book.id}.json.gz`), gzipSync(JSON.stringify(book) + '\n'));
  return book;
}

const realEstate = {
  realestate: '부동산학개론',
  civillaw: '민법 및 민사특별법',
  'broker-law': '공인중개사법령 및 중개실무',
  'realestate-public-law': '부동산공법',
  'registry-law': '부동산공시법령',
  'realestate-tax': '부동산세법',
};
const police = {
  'broker-law': ['police-science', '경찰학'],
  'registry-law': ['constitution', '헌법'],
  'realestate-tax': ['criminal-law', '형사법'],
};

async function withApp(repo, loadModules) {
  const appRequire = createRequire(join(repo, 'package.json'));
  const { createServer } = appRequire('vite');
  const server = await createServer({
    root: repo, configFile: false,
    cacheDir: join(root, '.next', 'pattern-import-vite'),
    appType: 'custom', optimizeDeps: { disabled: true },
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
  });
  try {
    return await loadModules(file => server.ssrLoadModule('/' + file));
  } finally {
    await server.close();
  }
}

async function readExams(repo, directory) {
  const source = join(repo, directory);
  const files = (await readdir(source)).filter(file => /^20\d\d(?:-\d+)?\.json$/u.test(file)).sort();
  return (await Promise.all(files.map(file => readJson(join(source, file))))).flat();
}

function examRefParts(ref) {
  const [examId, choice] = ref.split('#');
  const parts = /^(.*?)-(20\d\d)(?:-(.+?))?-Q(\d+)$/u.exec(examId);
  return parts && { examId, choice, year: +parts[2], session: parts[3], number: +parts[4] };
}

function examSession(value) {
  return String(value ?? '').replace(/^(?:제)?(\d+)차$/u, '$1');
}
const examKey = (year, session, number) => [year, examSession(session), number].join('/');

function referencesFor(site, subject, exams, webExams, accessible) {
  const byId = new Map(exams.map(exam => [exam.id, exam]));
  const byLocation = new Map(exams.map(exam => [examKey(exam.year,
    site === 'real-estate' ? undefined : exam.source_code ?? exam.round,
    exam.question_no), exam]));
  const website = new Map(webExams.map(exam => [examKey(exam.year, exam.sourceCode, exam.questionNo), exam]));
  return (ref, { rule }) => {
    const parts = examRefParts(ref);
    if (!parts) return undefined;
    const lookup = examKey(parts.year, parts.session, parts.number);
    const app = byId.get(parts.examId) ?? byLocation.get(lookup);
    const web = website.get(lookup);
    const sourceCode = web?.sourceCode;
    const href = web && (site === 'real-estate'
      ? `/exam/${subject}/${parts.year}/${parts.number}`
      : `/${site}/exam/${subject}/${parts.year}/${encodeURIComponent(sourceCode)}/${parts.number}`);
    const primary = !rule || ref === (rule.exampleRef ?? rule.workedSource?.ref ?? rule.sources?.[0]);
    const session = site === 'police' && parts.session === '5'
      ? app?.source?.replace(/^20\d\d년\s+/u, '') ?? '경찰간부'
      : sourceCode ?? (/^\d$/u.test(parts.session) ? parts.session + '차' : parts.session ?? '');
    const label = [`${parts.year}년`, session, `${parts.number}번`].filter(Boolean).join(' ');
    const details = { label, ...(href && { href }), ...(accessible && (!app || !accessible(app)) && { proOnly: true }) };
    if (!app || (!primary && href)) return details;

    const fullQuestion = !rule || !href;
    const selected = app.items?.find(item => String(item.key) === parts.choice);
    const correct = asArray(app.correct_choices ?? app.correct_choice ?? web?.correctChoices ?? web?.correctChoice).map(String);
    const options = (app.combo_choices?.length ? app.combo_choices : app.items) ?? [];
    const answerChoice = options.find(option => correct.includes(String(option.no ?? option.key)));
    const explanation = text(fullQuestion ? app.explanation_summary || selected?.explanation : selected?.explanation ?? app.explanation_summary);
    const stem = text(app.stem);
    const material = fullQuestion && text(app.material_text ?? app.material ?? app.figure_alt);
    const choices = fullQuestion ? options.map(item => [item.label, item.text].map(text).filter(Boolean).join(' '))
      : selected && (!correct.length || !/^[ㄱ-ㅎ,·\s]+$/u.test(selected.text) || correct.includes(parts.choice))
        ? [text(selected.text)] : null;
    const answer = correct.length > 1
      ? correct.map(no => options.find(item => String(item.no ?? item.key) === no)?.label ?? no).join(', ')
      : [answerChoice?.label, answerChoice?.text].map(text).filter(Boolean).join(' ');
    const images = asArray(web?.materialImages).filter(item => typeof item?.src === 'string' && item.src.startsWith('/'));
    return {
      ...details, ...(stem && { stem }), ...(material && { material }),
      ...(choices?.length && { choices }), ...(answer && { answer }), ...(explanation && { explanation }),
      ...(images.length && { images }),
    };
  };
}

function termLookup(terms, exams) {
  const ids = new Set(exams.map(exam => exam.id));
  const found = new Map();
  for (const [key, entries] of Object.entries(terms)) {
    if (!ids.has(key.split('|')[0])) continue;
    for (const entry of entries) {
      if (!found.has(entry.term)) found.set(entry.term, entry);
    }
  }
  return name => found.get(name);
}

function lawHref(source) {
  if (source.type === 'law' && source.name) {
    const article = /^제\s*\d+\s*조(?:\s*의\s*\d+)?/u.exec(source.article ?? '')?.[0]?.replaceAll(' ', '');
    return `https://www.law.go.kr/법령/${encodeURIComponent(source.name)}${article ? '/' + encodeURIComponent(article) : ''}`;
  }
  const number = source.number ?? source.no;
  if (source.type === 'case' && number) {
    const courtPath = /헌/u.test(number) ? '헌재결정례' : '판례';
    return `https://www.law.go.kr/${courtPath}/(${encodeURIComponent(number)})`;
  }
}

async function exportStaticApp(site, examTitle, repo, subjectPairs) {
  return withApp(repo, async module => {
    const { ruleQuestionCount, bookStats } = await module('src/data/patternBookCore.js');
    const { getPatternBookPreface } = await module('src/data/patternBookPreface.js');
    const { isSubjectExamAccessible } = await module('src/subjects/subjectPremiumAccess.js');
    const books = [];
    for (const [appId, id, title] of subjectPairs) {
      const parts = await readStaticParts(repo, appId);
      const exams = await readExams(repo, appId === 'civillaw' ? 'src/data/exam' : `src/data/subjects/${appId}/exam`);
      const webFile = await readJson(join(root, 'src/data', site === 'real-estate' ? 'exam-questions' : site, id + '.json'));
      const webExams = webFile.exams ?? webFile;
      const terms = await readJson(join(repo, 'src/data/explTerms', appId + '.json'));
      const counts = bookStats(parts);
      const book = normalizeBook({
        site, id, title, examTitle,
        subtitle: site === 'real-estate' ? '2016~2026년 기출' : '2022~2026년 기출',
        parts, offerIds: [id], preface: getPatternBookPreface(appId, counts), ruleQuestionCount,
        referenceFor: referencesFor(site, id, exams, webExams,
          exam => isSubjectExamAccessible(appId, exam, exams, false)),
        termFor: termLookup(terms, exams), basisHref: lawHref,
      });
      books.push(await writeBook(book));
    }
    return books;
  });
}

async function exportPublicService(repo) {
  return withApp(repo, async module => {
    const [{ loadPatternBook }, { patternEditionStats }, { ruleQuestionCount }, { getPatternBookPreface },
      { loadExamsForSubject }, { isSubjectExamAccessible }, { EASY_EXPLANATION_FILE_BY_SUBJECT }] = await Promise.all([
      module('src/data/patternBook.js'), module('src/data/patternBookEdition.js'), module('src/data/patternBookCore.js'),
      module('src/data/patternBookPreface.js'), module('src/data/subjectDataLoader.js'),
      module('src/subjects/subjectPremiumAccess.js'), module('src/data/easyExplanationSubjects.js'),
    ]);
    const offers = await readJson(join(root, 'src/lib/pc-access/app-offers.json'));
    const site = 'public-service';
    const subjects = offers.find(app => app.site === site).subjects;
    const books = [];
    for (const subject of subjects) {
      const { id: offerId, subjectId, source } = subject;
      const key = `${subjectId}-${source}`;
      const [{ exams: webExams }, allExams, parts, terms] = await Promise.all([
        readJson(join(root, 'src/data', site, subjectId + '.json')), loadExamsForSubject(subjectId), loadPatternBook(key),
        readJson(join(repo, 'src/data/explTerms', EASY_EXPLANATION_FILE_BY_SUBJECT[subjectId] + '.json')),
      ]);
      const exams = allExams.filter(exam => exam.source_code === source);
      const title = subject.title.split(' · ')[0];
      const book = normalizeBook({
        site, id: offerId.slice(site.length + 1), title, source, examTitle: '공무원',
        subtitle: '2017~2026년 기출', offerIds: [offerId], parts,
        preface: getPatternBookPreface(key, patternEditionStats(parts)), ruleQuestionCount, basisHref: lawHref,
        referenceFor: referencesFor(site, subjectId, exams, webExams,
          exam => isSubjectExamAccessible(subjectId, source, exam, exams, false)),
        termFor: termLookup(terms, exams),
      });
      books.push(await writeBook(book));
    }
    return books;
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [exam, repo] = process.argv.slice(2);
  if (!repo || !['real-estate', 'police', 'public-service'].includes(exam)) {
    console.error('Usage: node scripts/import-pattern-books-standard.mjs real-estate|police|public-service /path/to/app');
    process.exitCode = 2;
  } else {
    const source = resolve(repo);
    const books = exam === 'public-service'
      ? await exportPublicService(source)
      : await exportStaticApp(exam, exam === 'police' ? '경찰공무원' : '공인중개사', source, exam === 'police'
        ? Object.entries(police).map(([appId, [id, title]]) => [appId, id, title])
        : Object.entries(realEstate).map(([id, title]) => [id, id, title]));
    const volumes = books.flatMap(book => book.volumes);
    const sections = volumes.flatMap(volume => volume.sections);
    console.log({ exam, books: books.length, volumes: volumes.length, sections: sections.length,
      patterns: sections.reduce((total, section) => total + section.rules.length, 0) });
  }
}
