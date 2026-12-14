import appOffers from './app-offers.json';

const coreSubjects = {
  constitution: { title: '헌법', productId: 'premium_unlock_constitution', site: 'police' },
  'criminal-law': { title: '형사법', productId: 'premium_unlock_criminal_law', site: 'police' },
  'police-science': { title: '경찰학', productId: 'premium_unlock_police_science', site: 'police' },
  realestate: { title: '부동산학개론', productId: 'premium_unlock_realestate', site: 'real-estate' },
  civillaw: { title: '민법', productId: 'premium_unlock', site: 'real-estate' },
  'broker-law': { title: '중개사법', productId: 'premium_unlock_agency', site: 'real-estate' },
  'registry-law': { title: '공시법', productId: 'premium_unlock_registration', site: 'real-estate' },
  'realestate-tax': { title: '세법', productId: 'premium_unlock_tax', site: 'real-estate' },
  'realestate-public-law': { title: '공법', productId: 'premium_unlock_publiclaw', site: 'real-estate' },
} as const;

type PcSite = 'police' | 'real-estate' | 'firefighter';
type Platform = 'ios' | 'android';
export type PcSubject = string;
type PcOffer = {
  id: string;
  title: string;
  productId: string;
  bundle: string;
  subjectId: string;
  webId?: string;
  source?: string;
  questionFormat?: string;
  site: string;
  exam: string;
  platforms: readonly string[];
  lectureSubject?: string;
};
export const PC_SUBJECTS: Readonly<Record<string, PcOffer>> = Object.fromEntries([
  ...Object.entries(coreSubjects).map(([id, offer]): [string, PcOffer] => {
    const police = offer.site === 'police';
    return [id, { ...offer, id, subjectId: id, lectureSubject: id, exam: police ? '경찰공무원' : '공인중개사',
      bundle: police ? 'com.sanghyun.police' : 'com.sanghyun.civillaw', platforms: ['ios', 'android'] }];
  }),
  ...appOffers.flatMap(app => app.subjects.map((offer): [string, PcOffer] => [
    offer.id, { ...offer, site: app.site, exam: app.title, bundle: app.bundle },
  ])),
]);

export function pcSite(subject: PcSubject): PcSite | null {
  const offer = PC_SUBJECTS[subject];
  return offer?.lectureSubject ? offer.site as PcSite : null;
}

export function lecturePcSubject(site: PcSite, lectureSubject: string) {
  return Object.values(PC_SUBJECTS).find(offer => offer.site === site && offer.lectureSubject === lectureSubject)?.id;
}

export function isPcSubject(value: unknown): value is PcSubject {
  return typeof value === 'string' && Object.hasOwn(PC_SUBJECTS, value);
}

export function canLinkPcSubject(value: unknown): value is PcSubject {
  return isPcSubject(value) && PC_SUBJECTS[value].questionFormat !== 'written';
}

export const PC_APPS = appOffers.map(app => ({
  ...app,
  subjects: app.subjects.filter(offer => canLinkPcSubject(offer.id)),
}));

export function productSubject(productId: unknown): PcSubject | undefined {
  // The original police and real-estate builds only send the product ID.
  return Object.entries(coreSubjects).find(([, offer]) => offer.productId === productId)?.[0];
}

export function mobileOffer(request: { bundle?: unknown; subjectId?: unknown; productId?: unknown }, scope: string) {
  if (!canLinkPcSubject(scope)) return undefined;
  const offer = PC_SUBJECTS[scope];
  if (request.bundle === undefined) return productSubject(request.productId) === scope ? offer : undefined;
  return request.bundle === offer.bundle && request.subjectId === offer.subjectId &&
    (request.productId === undefined || request.productId === offer.productId) ? offer : undefined;
}

/**
 * 앱에 로그인한 채 구매·복원하면 QR 없이 같은 계정으로 PC Pro 가 열리는 앱(api/pc-access/app-login).
 * PC_SUBJECTS 에 있는 모든 앱 번들을 받는다(2026-12-14) — 과목을 더하면 저절로 따라온다.
 * 앱 쪽 연결 코드가 아직 없는 앱은 부르지 않을 뿐이라, 미리 열어 두어도 해가 없다.
 */
export const APP_LOGIN_BUNDLES: ReadonlySet<string> = new Set(Object.values(PC_SUBJECTS).map(offer => offer.bundle));

export function appLoginLinkable(subject: PcSubject) {
  return canLinkPcSubject(subject) && APP_LOGIN_BUNDLES.has(PC_SUBJECTS[subject].bundle);
}

/**
 * 앱이 보낸 본문으로 연결할 과목을 정한다.
 * - 번들 없이 productId 만 보내는 옛 형식: 경찰·공인중개사 앱(productSubject).
 * - 그 밖의 앱: 번들·과목 id·상품 id 셋이 모두 한 과목과 맞아야 한다(국가직·지방직처럼 과목 id 가 같은 상품을 가른다).
 */
export function appLoginSubject(request: { bundle?: unknown; subjectId?: unknown; productId?: unknown }): PcSubject | undefined {
  const subject = request.bundle === undefined
    ? productSubject(request.productId)
    : Object.values(PC_SUBJECTS).find(offer => offer.bundle === request.bundle &&
      offer.subjectId === request.subjectId && offer.productId === request.productId)?.id;
  return subject && appLoginLinkable(subject) && mobileOffer(request, subject) ? subject : undefined;
}

export function platformInOffer(subject: PcSubject, platform: Platform) {
  return PC_SUBJECTS[subject].platforms.includes(platform);
}
