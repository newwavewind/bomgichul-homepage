import { pcStudyReturnPath } from "@/lib/pc-access/study-context";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PcLecturePlan from '@/components/lectures/police/PcLecturePlan';
import { getPcStudyCounts } from '@/lib/pc-access/study-context';
import { PC_APPS, PC_SUBJECTS } from '@/lib/pc-access/catalog';
import { lecturePagePath } from '@/lib/lecture-sites';
import { hasPcPro } from '@/lib/pc-access/pro';
import { getPcViewer } from '@/lib/pc-access/session';
import { storeVerificationConfigured } from '@/lib/pc-access/store';

import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ site: string }>; searchParams: Promise<{ subject?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { site } = await params;
  const app = PC_APPS.find(entry => entry.site === site);
  const title = app ? `${app.title} PC Pro 앱 구매 연동` : '과목별 PC Pro 앱 구매 연동';
  return buildPageMetadata({
    title,
    description: app
      ? `모바일 앱에서 구매한 ${app.title} 과목을 홈페이지 계정에 연결해 PC Pro 기능을 이용하세요.`
      : '모바일 앱에서 구매한 과목을 홈페이지 계정에 연결해 PC Pro 기능을 이용하세요.',
    path: `/pc-pro/${site}`,
    noIndex: true,
  });
}

export default async function PcProExam({ params, searchParams }: Props) {
  const { site } = await params;
  const { subject } = await searchParams;
  const app = PC_APPS.find(entry => entry.site === site);
  if (!app) notFound();
  const offer = subject ? app.subjects.find(entry => entry.id === subject) : app.subjects[0];
  if (!offer) notFound();
  // 소방은 강의 화면(/firefighter/lectures/<과목>)에도 같은 이용 플랜이 있다. 여기서도 같은 컴포넌트로
  // 플랜을 보이고, 과목 강의 화면으로 가는 단추를 따로 둔다(예전에는 알약만 있어 빈 화면이었다).
  const lectureSubject = PC_SUBJECTS[offer.id]?.lectureSubject;
  const lectureHref = site === 'firefighter' && lectureSubject ? lecturePagePath(site, lectureSubject) : null;
  const viewer = await getPcViewer().catch(() => null);
  const pro = viewer ? await hasPcPro(viewer.id, offer.id, viewer.beta).catch(() => false) : false;
  return <div className="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <Link className="text-sm font-medium text-carbon" href="/pc-pro">← PC Pro 시험 선택</Link>
    <h1 className="text-3xl font-semibold text-ink">{app.title} PC Pro</h1>
    {app.subjects.some(entry => "legacy" in entry && entry.legacy) && (
      <p className="text-sm leading-relaxed text-smoke">
        앱에서 결제한 상품을 골라 QR로 연결해 주세요. 국가직이나 지방직을 따로 구매한 경우에도 기존 구매 내역으로 연결할 수 있어요.
      </p>
    )}
    <nav aria-label="구매한 과목" className="flex flex-wrap gap-2">
      {app.subjects.map(entry => <Link
        key={entry.id}
        href={'/pc-pro/' + site + '?subject=' + entry.id + '#' + site + '-pc-plan'}
        aria-current={entry.id === offer.id ? 'page' : undefined}
        className="rounded-full border border-mist px-4 py-2 text-sm font-medium text-carbon aria-[current=page]:bg-carbon aria-[current=page]:text-white"
      >{entry.title}</Link>)}
    </nav>
    <PcLecturePlan studyHref={getPcStudyCounts(offer.id) ? pcStudyReturnPath(offer.id) : undefined} key={offer.id} subject={offer.id} loggedIn={Boolean(viewer)} account={viewer?.label ?? null} pro={pro}
      linkingAvailable={storeVerificationConfigured()}/>
    {lectureHref && <p className="text-sm leading-relaxed text-smoke">
      강의는 과목별 칠판 강의 화면에서 들어요.{' '}
      <Link className="font-semibold text-carbon underline underline-offset-4" href={lectureHref}>{offer.title} 칠판 강의 보기 →</Link>
    </p>}
  </div>;
}
