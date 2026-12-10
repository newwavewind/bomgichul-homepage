import 'server-only';
import { canLinkPcSubject, isPcSubject, PC_SUBJECTS, pcSite } from './catalog';
import manifest from '../../../data/pc-pro-study/manifest.json';
import type { PcStudyFeature, PcStudyOffer } from './study-features';
import questionFeatures from '../../../data/pc-pro-study/question-index.json';
import notebookPaths from '../../../data/pc-pro-notes/index.json';
import { lecturePagePath } from '@/lib/lecture-sites';
import { storeAppName, storeLinksForOffer } from './app-store-links';

export type PcQuestionLocation = { site: string; subject: string; year: number; source?: string; no: number };
const webSubjects: Record<string, string> = { english: 'gong9', history: 'simhwa' };
const offers = Object.values(PC_SUBJECTS).filter(offer => canLinkPcSubject(offer.id));
// 처음 쓸 때 만든다(Cloudflare 에서는 모듈을 불러오는 순간 데이터를 읽을 수 없다).
let notebooks: Set<string> | undefined;
const index: Readonly<Record<string, number>> = questionFeatures;
const scopes: Readonly<Record<string, Partial<Record<PcStudyFeature, number>>>> = manifest.scopes;

export function getPcStudyCounts(scope: string) {
  return Object.hasOwn(scopes, scope) ? scopes[scope] : null;
}

export function pcQuestionLocation(path: string): PcQuestionLocation | null {
  if (path.length > 240) return null;
  const parts = path.split('/');
  const realEstate = parts.length === 5 && parts[1] === 'exam';
  if (!realEstate && (parts.length !== 7 || parts[2] !== 'exam')) return null;
  if (parts[0] !== '') return null;
  const [site, subject, year, source, no] = realEstate
    ? ['real-estate', parts[2], parts[3], undefined, parts[4]]
    : [parts[1], parts[3], parts[4], parts[5], parts[6]];
  if (!/^[\w-]+$/.test(site) || !/^[\w-]+$/.test(subject) ||
      !/^20\d{2}$/.test(year) || !/^[1-9]\d{0,2}$/.test(no)) return null;
  try {
    const sourceCode = source === undefined ? undefined : decodeURIComponent(source);
    if (sourceCode !== undefined && (!sourceCode.trim() || /[/\\?#\u0000-\u001f]/u.test(sourceCode))) return null;
    return { site, subject, year: Number(year), source: sourceCode, no: Number(no) };
  } catch {
    return null;
  }
}

export function pcQuestionPath(location: PcQuestionLocation) {
  const { site, subject, year, source, no } = location;
  return site === 'real-estate' ? `/exam/${subject}/${year}/${no}`
    : `/${site}/exam/${subject}/${year}/${encodeURIComponent(source ?? '')}/${no}`;
}

export function pcStudyReturnPath(scope: string) {
  if (!isPcSubject(scope)) return '/pc-pro';
  const offer = PC_SUBJECTS[scope];
  const prefix = offer.site === 'real-estate' ? '' : '/' + offer.site;
  return `${prefix}/exam/${webSubjects[offer.site] ?? offer.webId ?? offer.subjectId}`;
}

export function pcStudyPlanPath(scope: string) {
  const offer = PC_SUBJECTS[scope];
  const site = pcSite(scope);
  const path = site && offer.lectureSubject ? lecturePagePath(site, offer.lectureSubject)
    : `/pc-pro/${offer.site}?subject=${scope}`;
  return path + '#' + offer.site + '-pc-plan';
}

export function pcStudyOffers(site: string, subject: string, feature?: PcStudyFeature, source?: string): PcStudyOffer[] {
  return offers.filter(offer => {
    const webSubject = webSubjects[offer.site] ?? offer.webId ?? offer.subjectId;
    if (offer.site !== site || webSubject !== subject) return false;
    if (feature && !getPcStudyCounts(offer.id)?.[feature]) return false;
    if (source && ['public-service', 'english', 'gugeo'].includes(site)) {
      const edition = offer.source ?? (offer.id.endsWith('-national') ? '국가직'
        : offer.id.endsWith('-local') ? '지방직' : undefined);
      if (edition && !source.startsWith(edition)) return false;
    }
    return true;
  }).map(offer => ({
    id: offer.id, title: offer.title, plan: pcStudyPlanPath(offer.id),
    app: storeAppName(offer.bundle), stores: storeLinksForOffer(offer),
  }));
}

export function pcQuestionOffers(path: string, feature?: PcStudyFeature) {
  const location = pcQuestionLocation(path);
  return location ? pcStudyOffers(location.site, location.subject, feature, location.source) : [];
}

export function pcQuestionFeatures(path: string) {
  const location = pcQuestionLocation(path);
  const mask = location ? index[pcQuestionPath(location)] ?? 0 : 0;
  const feature = 'traps' as const;
  const offers = mask & 2 ? pcQuestionOffers(path, feature) : [];
  return offers.length ? [{ feature, offers }] : [];
}

export function pcQuestionHasNotebook(path: string) {
  const location = pcQuestionLocation(path);
  return location !== null && (notebooks ??= new Set(notebookPaths)).has(pcQuestionPath(location));
}
