import { PcSubjectTools } from "@/components/pc-pro/PcSubjectTools";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrackConceptDetailView } from "@/components/exam-track/TrackConceptDetailView";
import { TrackConceptPartList, type TrackConceptPartGroup } from "@/components/exam-track/TrackConceptPartList";
import type { TrackConceptStatement } from "@/components/exam-track/TrackConceptStatements";
import { BackLink } from "@/components/ui/BackLink";
import { SimpleAppInstallStrip } from "@/components/ui/SimpleAppInstallStrip";
import { formatExamRefLabel } from "@/lib/exam-track/sourceLabel";
import { getConceptCommunityPosts } from "@/lib/concept-community";
import { getUserActivityScores } from "@/lib/activity";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildPublicServiceLearningResourceJsonLd,
  truncateDescription,
} from "@/lib/seo";
import type { ExamTrackConfig, ExamTrackExam, ExamTrackSubjectContent } from "./types";
import { trackConceptQuestionCounts, trackHasConcepts } from "./concept-list";
import { trackConceptSeoTitle, trackSubjectName } from "./subject-title";

export type TrackConceptApi = {
  getSubject: (subjectId: string) => ExamTrackSubjectContent | null;
  getConcept: (
    subjectId: string,
    slug: string,
  ) => ExamTrackSubjectContent["concepts"][number] | null;
  getLinkedExams: (subjectId: string, conceptSlug: string, limit?: number) => (ExamTrackExam | undefined)[];
};

/** 과목 라우트 — 과목은 소수라 전부 미리 만든다. */
export function trackSubjectStaticParams(subjectIds: string[]) {
  return subjectIds.map((subject) => ({ subject }));
}

/** 개념 상세 라우트 — 과목당 앞 10개만 미리 만든다. */
export function trackConceptStaticParams(api: TrackConceptApi, subjectIds: string[]) {
  return subjectIds.flatMap((subject) =>
    (api.getSubject(subject)?.concepts ?? [])
      .slice(0, 10)
      .map((concept) => ({ subject, slug: concept.slug })),
  );
}

function buildTrackConceptStatements(
  trackId: string,
  conceptSlug: string,
  allExams: ExamTrackExam[],
  linkedExams: ExamTrackExam[],
  hrefFor: (exam: ExamTrackExam) => string,
): TrackConceptStatement[] {
  const preciselyTagged = allExams.flatMap((exam) =>
    exam.items
      .filter((item) => item.taxonomy_unit_id === conceptSlug)
      .map((item) => ({ exam, item })),
  );
  const candidates = preciselyTagged.length > 0
    ? preciselyTagged
    : linkedExams.flatMap((exam) => exam.items.map((item) => ({ exam, item })));
  const seen = new Set<string>();
  return candidates
    .filter(({ item }) => item.text.trim().length > 8 && (item.answer === "O" || item.answer === "X"))
    .filter(({ item }) => (seen.has(item.text.trim()) ? false : (seen.add(item.text.trim()), true)))
    .map(({ exam, item }, index) => ({
      id: `${exam.id}:${item.key}:${index}`,
      text: item.text,
      answer: item.answer,
      explanation: item.explanation,
      sourceLabel: formatExamRefLabel(trackId, exam.year, exam.sourceCode, exam.questionNo),
      href: hrefFor(exam),
    }));
}

export function trackConceptListMetadata(track: ExamTrackConfig, api: TrackConceptApi, subjectId: string) {
  const data = api.getSubject(subjectId);
  if (!data || !trackHasConcepts(data)) return {};
  const name = trackSubjectName(track.label, data.subject.label).name;
  return buildPageMetadata({
    title: `${name} 기출 올인원`,
    description: `${name} 시험에 필요한 핵심 개념 ${data.concepts.length}개를 기출 해설 중심으로 정리했습니다. 단원별 개념과 관련 기출문제를 무료로 학습하세요.`,
    path: `${track.basePath}/concepts/${subjectId}`,
  });
}

export async function TrackConceptListPage({
  track,
  api,
  subjectId,
}: {
  track: ExamTrackConfig;
  api: TrackConceptApi;
  subjectId: string;
}) {
  const data = api.getSubject(subjectId);
  // 개념이 없는 과목(기출만 실은 노무사·세무사·감정평가사 등)은 빈 목록 대신 404 를 낸다. 까닭은 trackHasConcepts 주석.
  if (!data || !trackHasConcepts(data)) notFound();
  const path = `${track.basePath}/concepts/${subjectId}`;
  const description = `${data.subject.label} 기출 논점을 정리한 핵심 개념 ${data.concepts.length}개`;
  const groups: TrackConceptPartGroup[] = [];
  for (const concept of data.concepts) {
    const chapter = concept.chapterKo || concept.category || "핵심 개념";
    let part = groups.find((item) => item.chapter === chapter);
    if (!part) {
      part = { chapter, sections: [] };
      groups.push(part);
    }
    const section = concept.sectionKo || concept.category || "핵심 개념";
    let sectionGroup = part.sections.find((item) => item.section === section);
    if (!sectionGroup) {
      sectionGroup = { section, orderNo: String(part.sections.length + 1).padStart(2, "0"), items: [] };
      part.sections.push(sectionGroup);
    }
    sectionGroup.items.push(concept);
  }
  return (
    <div className="hp-cx px-4 py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildPublicServiceLearningResourceJsonLd({
              name: `${data.subject.label} 기출 핵심 개념`,
              description,
              path,
              learningResourceType: "Concept",
              educationalLevel: track.educationalLevel,
              aboutName: track.aboutName,
            }),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildBreadcrumbJsonLd([
              { name: "홈", path: "/" },
              { name: track.label, path: track.basePath },
              { name: `${data.subject.label} 핵심 개념`, path },
            ]),
          ),
        }}
      />
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <BackLink href={track.basePath}>{track.shortLabel} 과목</BackLink>
        <header className="mt-6 border-b border-mist pb-8">
          <h1 className="font-display text-heading font-semibold text-ink">
            {trackSubjectName(track.label, data.subject.label).name} 기출 올인원
          </h1>
          <Link href={`${track.basePath}/exam/${subjectId}`} className="mt-3 inline-flex items-center gap-1 font-display text-body-sm font-semibold text-ios-blue hover:underline">
            {trackSubjectName(track.label, data.subject.label).name} 기출문제 →
          </Link>
        </header>
        <div className="mt-5"><PcSubjectTools site={track.basePath.slice(1)} subject={subjectId} features={["law"]} /></div>
        <div className="mt-10"><TrackConceptPartList groups={groups} hrefBase={`${track.basePath}/concepts/${subjectId}`} questionCounts={trackConceptQuestionCounts(data)} /></div>
        <SimpleAppInstallStrip scope={track.communityScope} />
      </div>
    </div>
  );
}

export function trackConceptDetailMetadata(
  track: ExamTrackConfig,
  api: TrackConceptApi,
  subjectId: string,
  slug: string,
) {
  const data = api.getSubject(subjectId);
  const concept = api.getConcept(subjectId, slug);
  if (!data || !concept) return {};
  const name = trackSubjectName(track.label, data.subject.label).name;
  return buildPageMetadata({
    title: `${trackConceptSeoTitle(data.concepts, concept)} | ${name} 기출 올인원`,
    description: truncateDescription(
      `${name} · ${concept.titleKo}. ${concept.definition}`,
    ),
    path: `${track.basePath}/concepts/${subjectId}/${slug}`,
  });
}

export async function TrackConceptDetailPage({
  track,
  api,
  subjectId,
  slug,
}: {
  track: ExamTrackConfig;
  api: TrackConceptApi;
  subjectId: string;
  slug: string;
}) {
  const data = api.getSubject(subjectId);
  const concept = api.getConcept(subjectId, slug);
  if (!data || !concept) notFound();
  const linkedExams = api.getLinkedExams(subjectId, slug, 12).filter(Boolean) as ExamTrackExam[];
  const index = data.concepts.findIndex((item) => item.slug === slug);
  const prev = index > 0 ? data.concepts[index - 1] : null;
  const next =
    index >= 0 && index < data.concepts.length - 1 ? data.concepts[index + 1] : null;
  const listHref = `${track.basePath}/concepts/${subjectId}`;
  const subjectKey = `${track.communityScope}:${subjectId}`;
  // 커뮤니티 글은 공개 데이터라 서버에서 그대로 그린다(SEO 본문 유지).
  // 뷰어별 표시(내 좋아요 등)는 클라이언트 몫이므로 userId 자리는 null 이다.
  const communityPosts = await getConceptCommunityPosts(subjectKey, slug, null);
  const authorIds = [...communityPosts.map((post) => post.user_id), ...communityPosts.flatMap((post) => post.comments.map((comment) => comment.user_id))];
  const activity = await getUserActivityScores(authorIds);
  const authorRanks = Object.fromEntries(Object.entries(activity).map(([id, value]) => [id, value.rank]));
  const hrefFor = (exam: ExamTrackExam) => `${track.basePath}/exam/${subjectId}/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`;
  const statements = buildTrackConceptStatements(track.id, slug, data.exams, linkedExams, hrefFor);
  return (
    <>
    <TrackConceptDetailView
      subjectLabel={data.subject.label}
      listHref={listHref}
      concept={concept}
      linkedExams={linkedExams}
      examHrefFor={(exam) => `${track.basePath}/exam/${subjectId}/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`}
      prev={prev}
      next={next}
      prevHref={prev ? `${listHref}/${prev.slug}` : null}
      nextHref={next ? `${listHref}/${next.slug}` : null}
      subjectKey={subjectKey}
      initialPosts={communityPosts}
      authorRanks={authorRanks}
      statements={statements}
    />
    <div className="px-4 pb-8">
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <SimpleAppInstallStrip scope={track.communityScope} />
      </div>
    </div>
    </>
  );
}
