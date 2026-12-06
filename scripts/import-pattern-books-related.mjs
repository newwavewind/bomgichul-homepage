import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { normalizeBook, readStaticParts, writeBook } from './import-pattern-books-standard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = promisify(execFile);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const baseId = ref => ref.split('#')[0];
const withoutBold = text => typeof text === 'string' ? text.replaceAll('**', '') : undefined;
const normalizeTerm = label => label.replace(/\s+/gu, '');

async function moduleAt(repo, file) {
  const require = createRequire(join(repo, 'package.json'));
  const { build } = require('esbuild');
  const { outputFiles } = await build({
    entryPoints: [join(repo, file)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

async function releaseFile(repo, commit, file) {
  return (await git('git', ['show', `${commit}:${file}`], { cwd: repo, maxBuffer: 8 * 1024 * 1024 })).stdout;
}

async function releaseParts(repo, commit, id, pickPartFiles) {
  const dir = `src/data/patternBook/${id}`;
  const { stdout } = await git('git', ['ls-tree', '-r', '--name-only', commit, '--', dir], { cwd: repo });
  const files = stdout.trim().split('\n').filter(file => file.endsWith('.json'));
  return pickPartFiles(await Promise.all(files.map(async file => ({ path: file, data: JSON.parse(await releaseFile(repo, commit, file)) }))));
}

async function readExams(repo, site, { id, label }) {
  const dir = site === 'social-worker' ? join(repo, 'src/data/subjects', id, 'exam') : join(repo, 'src/data/exam');
  const filenames = (await readdir(dir)).filter(file => site === 'social-worker' ? /^\d{4}\.json$/u.test(file)
    : file.startsWith(label + '-') && file.endsWith('.json'));
  return (await Promise.all(filenames.map(file => readJson(join(dir, file))))).flat();
}

function glossaryFor(file, lawSourceLinks) {
  const glossary = new Map();
  for (const terms of Object.values(file)) {
    for (const term of terms) {
      if (!term.term || !term.def) continue;
      const key = normalizeTerm(term.term);
      if (glossary.has(key) && !term.basis) continue;
      const sources = term.basis ? lawSourceLinks([term.basis]) : [];
      glossary.set(key, {
        definition: term.def,
        hanja: term.hanja,
        tip: term.tip,
        sources: sources.length ? sources : term.basis,
      });
    }
  }
  return label => glossary.get(normalizeTerm(label));
}

function referenceBuilder({ site, subject, exams, websiteExams, locked }) {
  const appById = new Map(exams.map(exam => [exam.id, exam]));
  const websiteById = new Map(websiteExams.map(exam => [exam.id, exam]));

  return ref => {
    const id = baseId(ref);
    const exam = appById.get(id);
    if (!exam) throw new Error(`${site}/${subject}: missing app exam ${id}`);
    const website = websiteById.get(id);
    const session = site === 'social-worker' ? `제${exam.round}회` : exam.source_code;
    const href = website && ['', site, 'exam', subject, website.year, encodeURIComponent(website.sourceCode), website.questionNo].join('/');
    const figure = website?.material?.image ?? exam.figure;
    const images = figure?.startsWith('/exam-figures/') && existsSync(join(root, 'public', figure))
      ? [{ src: figure, alt: `${exam.year}년 ${session} ${exam.question_no}번 기출 자료` }] : undefined;
    const choices = exam.items?.map(item => withoutBold(item.text));
    return {
      id: ref,
      label: `${exam.year}년 ${session} ${exam.question_no}번`,
      href,
      stem: withoutBold(exam.stem),
      material: withoutBold(exam.material?.text ?? exam.material),
      images,
      choices: choices?.some(Boolean) ? choices : undefined,
      answer: exam.correct_choice == null ? undefined : String(exam.correct_choice),
      explanation: withoutBold(exam.explanation_summary ?? exam.items?.find(item => String(item.key) === String(exam.correct_choice))?.explanation),
      proOnly: locked.has(id),
    };
  };
}

function canonicalizeReferences(references, primaryReferenceId, twins) {
  const canonical = ref => twins.get(baseId(ref))?.examId ?? baseId(ref);
  const merged = new Map();
  for (const reference of references ?? []) {
    const id = canonical(reference.id);
    const previous = merged.get(id);
    const eligible = [previous, reference].filter(Boolean).sort((a, b) => {
      return Number(Boolean(a.proOnly)) - Number(Boolean(b.proOnly))
        || Number(Boolean(b.href)) - Number(Boolean(a.href));
    })[0];
    merged.set(id, { ...eligible, id, related: Boolean(reference.related && (!previous || previous.related)) });
  }
  return {
    references: merged.size ? [...merged.values()] : undefined,
    primaryReferenceId: primaryReferenceId && merged.has(canonical(primaryReferenceId)) ? canonical(primaryReferenceId) : undefined,
  };
}

function textbookHref(ref) {
  return `https://www.nfsa.go.kr/nfsa/releaseinformation/archive/materials/?boardId=bbs_0000000000000035&category=&cntId=${ref.cntId}&mode=view&pageIdx=&searchCondition=&searchKeyword=`;
}

function textbookSources(refs) {
  return (refs ?? []).map(ref => ({
    label: `중앙소방학교 · ${ref.book} ${ref.page}쪽`,
    href: textbookHref(ref),
  }));
}

function basisHref(item, lawSourceLinks) {
  if (item.type === 'law' && item.name) {
    const article = /^제\s*\d+\s*조(?:\s*의\s*\d+)?/u.exec(item.article ?? '')?.[0]?.replace(/\s+/gu, '');
    const suffix = article ? '/' + encodeURIComponent(article) : '';
    return 'https://www.law.go.kr/법령/' + encodeURIComponent(item.name) + suffix;
  }
  return lawSourceLinks([item])[0]?.url;
}

async function copyFigure(repo, commit, site, id, sectionId, figure, written) {
  const file = basename(figure.src);
  if (!/^[-a-zA-Z0-9.]+\.webp$/u.test(file) || !figure.src.startsWith(`/pattern-figures/${id}/`)) {
    throw new Error(`Unexpected textbook figure path: ${figure.src}`);
  }
  if (written.get(file) && written.get(file) !== figure.src) {
    throw new Error(`Duplicate textbook figure basename: ${file}`);
  }
  if (!written.has(file)) {
    const bytes = commit
      ? (await git('git', ['show', `${commit}:public${figure.src}`], { cwd: repo, encoding: 'buffer' })).stdout
      : await readFile(join(repo, 'public', figure.src));
    const directory = join(root, 'data/pattern-books/media', site, id);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, file), bytes);
    written.set(file, figure.src);
  }
  return {
    src: '/api/pc-access/pattern-book-figures/' + [site, id, sectionId, file].map(encodeURIComponent).join('/'),
    alt: figure.alt,
    caption: figure.caption,
    credit: figure.credit,
    href: figure.source?.cntId ? textbookHref(figure.source) : undefined,
    width: figure.w,
    height: figure.h,
  };
}

async function importSite(site, repo, commit) {
  const social = site === 'social-worker';
  const [manifest, offers, core, access, law, editionStats, preface] = await Promise.all([
    readJson(join(root, 'src/data', site, 'manifest.json')),
    readJson(join(root, 'src/lib/pc-access/app-offers.json')),
    moduleAt(repo, 'src/data/patternBookCore.js'),
    moduleAt(repo, 'src/subjects/subjectPremiumAccess.js'),
    moduleAt(repo, 'src/utils/lawSourceLinks.js'),
    social ? moduleAt(repo, 'src/data/patternBookEdition.js') : undefined,
    commit ? releaseFile(repo, commit, 'src/data/patternBookPreface.js').then(source =>
      import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))) : moduleAt(repo, 'src/data/patternBookPreface.js'),
  ]);
  const siteOffers = offers.find(offer => offer.site === site)?.subjects ?? [];

  for (const { id, label } of manifest) {
    const [parts, exams, website, glossary] = await Promise.all([
      commit ? releaseParts(repo, commit, id, core.pickPartFiles) : readStaticParts(repo, id),
      readExams(repo, site, { id, label }),
      readJson(join(root, 'src/data', site, id + '.json')),
      readJson(join(repo, 'src/data/explTerms', (social ? id : label) + '.json')),
    ]);
    if (!parts.length || !exams.length) throw new Error(`Missing source material for ${site}/${id}`);
    const offerIds = siteOffers.filter(offer => offer.subjectId === id).map(offer => offer.id);
    if (!offerIds.length) throw new Error(`Missing PC offer for ${site}/${id}`);

    const locked = new Set();
    if (social) {
      for (const exam of exams) {
        if (!access.isSubjectExamAccessible(id, exam, exams, false)) locked.add(exam.id);
      }
    } else {
      for (const source of new Set(exams.map(exam => exam.source_code))) {
        const sourceExams = exams.filter(exam => exam.source_code === source);
        for (const exam of access.partitionSubjectExamsByAccess(id, source, sourceExams, sourceExams, false).locked) locked.add(exam.id);
      }
    }

    const twins = core.buildTwinMap?.(exams) ?? new Map();
    const originalRules = new Map(parts.flatMap(part => part.sections.flatMap(section => section.rules)).map(rule => [rule.id, rule]));
    const referenceFor = referenceBuilder({ site, subject: id, exams, websiteExams: website.exams, locked });
    const book = normalizeBook({
      site, id, title: label, examTitle: social ? '사회복지사 1급' : '소방공무원',
      source: social ? '2017~2026' : '2018~2026',
      offerIds,
      preface: preface.getPatternBookPreface(id, editionStats?.patternEditionStats(parts)),
      parts: parts.map(part => ({ ...part, sections: part.sections.map(section => ({
        ...section,
        examples: [...section.examIds ?? [], ...section.examples ?? []],
      })) })),
      referenceFor,
      termFor: glossaryFor(glossary, law.lawSourceLinks),
      basisHref: item => basisHref(item, law.lawSourceLinks),
      ruleQuestionCount: rule => core.ruleQuestionCount(rule, twins),
    });

    const writtenFigures = new Map();
    for (const volume of book.volumes) {
      for (const section of volume.sections) {
        section.references = canonicalizeReferences(section.references, undefined, twins).references;
        for (const rule of section.rules) {
          const original = originalRules.get(rule.id);
          const references = rule.references?.map(ref => ({
            ...ref, ...referenceFor(ref.id), related: ref.related,
          }));
          Object.assign(rule, canonicalizeReferences(references, rule.primaryReferenceId, twins));
          if (original.figures?.length) {
            rule.figures = [];
            for (const figure of original.figures) {
              rule.figures.push(await copyFigure(repo, commit, site, id, section.id, figure, writtenFigures));
            }
          }
          const sources = [...rule.sources ?? [], ...textbookSources(original.refs)];
          if (sources.length) rule.sources = [...new Map(sources.map(source => [source.label, source])).values()];
        }
      }
    }
    await writeBook(book);
    const sections = book.volumes.flatMap(volume => volume.sections);
    const rules = sections.flatMap(section => section.rules);
    const distinctExams = new Set(sections.flatMap(section => [
      ...section.references ?? [],
      ...section.rules.flatMap(rule => rule.references ?? []),
    ]).map(ref => ref.id));
    console.log(`${site}/${id}: ${sections.length} sections, ${rules.length} patterns, ${distinctExams.size} exams`);
  }
}

const [site, checkout, commit] = process.argv.slice(2);
if (!['social-worker', 'firefighter'].includes(site) || !checkout) {
  throw new Error('Usage: node scripts/import-pattern-books-related.mjs <social-worker|firefighter> <app-checkout> [firefighter-release-commit]');
}
await importSite(site, resolve(checkout), commit);
