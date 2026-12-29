import { pcQuestionFeatures, pcQuestionOffers, pcQuestionHasNotebook } from "@/lib/pc-access/study-context";
import { PcSubjectTools } from "@/components/pc-pro/PcSubjectTools";
import { QuestionNavLabel } from "@/components/exam/QuestionNavLabel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamTrackQuestion } from "@/components/exam-track/ExamTrackQuestion";
import { EnglishPassageNotes } from "@/components/english/EnglishPassageNotes";
import { readingSource } from "@/lib/exam-track/reading";
import { TrackPrompt } from "@/components/exam-track/TrackPrompt";
import { ExamMaterialFigure } from "@/components/exam/ExamMaterialFigure";
import { ExamStructuredMaterials } from "@/components/exam/ExamStructuredMaterials";
import { ExamSubjectNotice } from "@/components/exam/ExamSubjectNotice";
import { TrackLearningTools } from "@/components/exam-track/TrackLearningTools";
import { TrackExamSessionOverview } from "@/components/exam-track/TrackExamSessionOverview";
import { SubjectUnitShare } from "@/components/exam-track/SubjectUnitShare";
import { loadTrackSubjectToc } from "@/lib/exam-track/toc";
import { ExamQuestionJumpBar } from "@/components/exam/ExamQuestionJumpBar";
import {
  buildExplanationOverview,
  ExamQuestionSeoExplanations,
  hasExamQuestionSeoExplanations,
} from "@/components/exam/ExamQuestionSeoExplanations";
import { examGlossaryTerms } from "@/lib/exam-glossary";
import { housingExplanationSources } from "@/lib/housing-explanation-sources";
import { ExamSeoExplanationDetails } from "@/components/exam/ExamSeoExplanationDetails";
import { ExamSessionCard } from "@/components/exam/ExamSessionCard";
import { ExamSessionGroup } from "@/components/exam/ExamSessionGroup";
import { BookmarkButton } from "@/components/exam/BookmarkButton";
import { QuestionMemoPanel } from "@/components/exam/QuestionMemoPanel";
import { mullyuPaper } from "@/lib/mullyu-paper";
import { QuestionStem } from "@/components/exam/QuestionStem";
import { getTrackQuestionPresentation } from "@/components/exam-track/questionPresentation";
import {
  SubjectiveAnswer,
  SubjectivePassage,
} from "@/components/exam-track/ExamSubjectiveQuestion";
import { BackLink } from "@/components/ui/BackLink";
import { SimpleAppInstallStrip } from "@/components/ui/SimpleAppInstallStrip";
import { trackHidesExamSourceLabel } from "@/lib/exam-track/sourceLabel";
import { toExamOxCombos } from "@/lib/exam-track/combo-choices";
import { examMemoSubjectKey } from "@/lib/question-memos";
import {
  buildBreadcrumbJsonLd,
  buildExamPageDescription,
  buildExamQuizJsonLd,
  buildPageMetadata,
  buildPublicServiceLearningResourceJsonLd,
  truncateDescription,
} from "@/lib/seo";
import type { ExamTrackConfig, ExamTrackExam, ExamTrackSubjectContent } from "./types";
import { examRenderKind } from "./exam-render";
import { trackSessionSubjectName, trackSubjectName } from "./subject-title";

export type TrackExamApi = {
  getSubject: (subjectId: string) => ExamTrackSubjectContent | null;
  getExam: (
    subjectId: string,
    year: number,
    sourceCode: string,
    questionNo: number,
  ) => ExamTrackExam | null;
  getExamSessions: (
    subjectId: string,
  ) => { year: number; sourceCode: string; count: number; firstQuestionNo: number }[];
};

/** 과목 라우트 — 과목은 소수라 전부 미리 만든다. */
export function trackSubjectStaticParams(subjectIds: string[]) {
  return subjectIds.map((subject) => ({ subject }));
}

/** 연도·회차 라우트 — 최근 1개년만 미리 만든다. */
export function trackSessionStaticParams(api: TrackExamApi, subjectIds: string[]) {
  return subjectIds.flatMap((subject) => {
    const sessions = api.getExamSessions(subject);
    const latestYear = Math.max(...sessions.map((session) => session.year), 0);
    return sessions
      .filter((session) => session.year === latestYear)
      .map((session) => ({ subject, year: String(session.year), source: session.sourceCode }));
  });
}

export function trackExamSubjectMetadata(track: ExamTrackConfig, api: TrackExamApi, subjectId: string) {
  const data = api.getSubject(subjectId);
  if (!data) return {};
  const name = trackSubjectName(track.label, data.subject.label).name;
  return buildPageMetadata({
    title: `${name} 기출문제`,
    description: `${name} 기출문제 ${data.exams.length}문항을 연도·회차별로 제공합니다. 정답과 선지별 해설을 확인하고 무료로 반복 학습하세요.`,
    path: `${track.basePath}/exam/${subjectId}`,
    noIndex: data.exams.length === 0,
  });
}

export async function TrackExamSubjectPage({
  track,
  api,
  subjectId,
}: {
  track: ExamTrackConfig;
  api: TrackExamApi;
  subjectId: string;
}) {
  const data = api.getSubject(subjectId);
  if (!data) notFound();
  const path = `${track.basePath}/exam/${subjectId}`;
  const description = `${data.subject.label} 기출 ${data.exams.length}문항과 정답 해설`;
  const toc = await loadTrackSubjectToc(track.basePath.replace(/^\//, ""), subjectId);
  const sessions = api.getExamSessions(subjectId);
  const housingFirstStage = new Set(["accounting", "facilities", "civil-law"]);
  const gyeongbiFirstStage = new Set(["beophak", "mingan"]);
  const sessionsByGroup = sessions.reduce<Map<string, typeof sessions>>((groups, session) => {
    const groupLabel =
      track.id === "housing"
        ? housingFirstStage.has(subjectId)
          ? "1차"
          : "2차"
        : track.id === "gyeongbi"
          ? gyeongbiFirstStage.has(subjectId)
            ? "1차"
            : "2차"
        : track.id === "youth"
          ? `${data.subject.track} 필기`
        : track.id === "haengjeongsa" || track.id === "semusa" || track.id === "sanan" || track.id === "sonhae" || track.id === "nomusa"
          ? "1차 필기"
        : track.id === "mullyu" || trackHidesExamSourceLabel(track.id)
            ? track.sessionEyebrow
            : session.sourceCode;
    groups.set(groupLabel, [...(groups.get(groupLabel) ?? []), session]);
    return groups;
  }, new Map());
  return (
    <div className="bg-white px-4 py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildPublicServiceLearningResourceJsonLd({
              name: `${data.subject.label} 기출문제`,
              description,
              path,
              learningResourceType: "Quiz",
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
              { name: `${data.subject.label} 기출문제`, path },
            ]),
          ),
        }}
      />
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <BackLink href={track.basePath}>{track.shortLabel} 과목</BackLink>
        <header className="mt-6 border-b border-mist pb-8">
          <h1 className="font-display text-heading font-semibold text-ink">
            {trackSubjectName(track.label, data.subject.label).name} 기출문제
          </h1>
        </header>
        <TrackLearningTools
          scope={track.communityScope}
          subjectId={subjectId}
          basePath={track.basePath}
          toc={toc}
          proTools={<PcSubjectTools site={track.basePath.slice(1)} subject={subjectId} features={["ox", "audio"]} />}
        />
        <section className="mt-10">
          {sessions.length === 0 ? (
            <p className="max-w-2xl rounded-[var(--radius-cards)] border border-mist bg-paper px-5 py-4 font-display text-body-sm text-smoke">
              {data.subject.label} 연도별 문항은{" "}
              <Link href={track.basePath} className="font-semibold text-[color:light-dark(#0066d6,var(--color-carbon))] underline-offset-2 hover:underline">
                {track.shortLabel} 학습 홈
              </Link>
              의 다른 과목에서 해설과 함께 풀 수 있습니다.
            </p>
          ) : null}
          <div className={`grid gap-6 ${sessionsByGroup.size > 1 ? "lg:grid-cols-2" : "max-w-2xl"}`}>
            {[...sessionsByGroup.entries()].map(([groupLabel, groupSessions]) => (
              <ExamSessionGroup key={groupLabel} title={groupLabel}>
                {groupSessions.map((session) => (
                  <ExamSessionCard
                    key={`${session.year}-${session.sourceCode}`}
                    href={`${path}/${session.year}/${encodeURIComponent(session.sourceCode)}/${session.firstQuestionNo}`}
                    year={session.year}
                    questionCount={session.count}
                  />
                ))}
              </ExamSessionGroup>
            ))}
          </div>
        </section>
        <SubjectUnitShare exams={data.exams.filter((exam) => examRenderKind(exam))} subjectLabel={data.subject.label} />
        <SimpleAppInstallStrip scope={track.communityScope} />
      </div>
    </div>
  );
}

export function trackExamSessionMetadata(
  track: ExamTrackConfig,
  api: TrackExamApi,
  subjectId: string,
  year: string,
  source: string,
) {
  const data = api.getSubject(subjectId);
  if (!data) return {};
  const exams = data.exams.filter(
    (exam) => exam.year === Number(year) && exam.sourceCode === source && examRenderKind(exam),
  );
  const categories = [...new Set(exams.map((exam) => exam.category).filter(Boolean))].slice(0, 4);
  return buildPageMetadata({
    title: `${year}년 ${trackSessionSubjectName(track.label, source, data.subject.label)} 기출문제 ${exams.length}문항 정답·해설`,
    description: truncateDescription(
      `${year}년 ${source} ${data.subject.label} 기출 ${exams.length}문항의 발문과 정답, 해설 요약을 한 쪽에 모았습니다.` +
        (categories.length ? ` 출제 단원: ${categories.join(", ")}.` : "") +
        " 문항마다 선지별 해설을 보며 직접 풀어 볼 수 있습니다.",
    ),
    path: `${track.basePath}/exam/${subjectId}/${year}/${source}`,
    noIndex: exams.length === 0,
  });
}

export function TrackExamSessionPage({
  track,
  api,
  subjectId,
  year,
  source,
}: {
  track: ExamTrackConfig;
  api: TrackExamApi;
  subjectId: string;
  year: string;
  source: string;
}) {
  const data = api.getSubject(subjectId);
  if (!data) notFound();
  const exams = data.exams
    .filter((exam) => exam.year === Number(year) && exam.sourceCode === source && examRenderKind(exam))
    .sort((a, b) => a.questionNo - b.questionNo);
  if (!exams.length) notFound();
  const listBase = `${track.basePath}/exam/${subjectId}/${year}/${encodeURIComponent(source)}`;
  const path = `${track.basePath}/exam/${subjectId}/${year}/${source}`;
  const sessions = api.getExamSessions(subjectId);
  const index = sessions.findIndex((session) => String(session.year) === year && session.sourceCode === source);
  const newer = index > 0 ? sessions[index - 1] : null;
  const older = index >= 0 && index < sessions.length - 1 ? sessions[index + 1] : null;
  const sessionHref = (session: { year: number; sourceCode: string }) =>
    `${track.basePath}/exam/${subjectId}/${session.year}/${encodeURIComponent(session.sourceCode)}`;
  const showSource = !trackHidesExamSourceLabel(track.id);
  const title = `${year}년${showSource ? ` ${source}` : ""} ${data.subject.label} 기출문제`;
  const sessionSubject = trackSubjectName(track.label, data.subject.label);
  return (
    <div className="bg-white px-4 py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildBreadcrumbJsonLd([
              { name: "홈", path: "/" },
              { name: track.label, path: track.basePath },
              { name: data.subject.label, path: `${track.basePath}/exam/${subjectId}` },
              { name: `${year}년 ${source}`, path },
            ]),
          ),
        }}
      />
      <article className="mx-auto max-w-4xl">
        <BackLink href={`${track.basePath}/exam/${subjectId}`}>{data.subject.label} 연도 선택</BackLink>
        <header className="mt-4 rounded-2xl border border-mist bg-white p-5 md:p-6">
          <p className="font-display text-[13px] font-semibold text-electric-blue">
            {sessionSubject.merged ? sessionSubject.name : `${track.label} · ${data.subject.label}`}
          </p>
          <h1 className="mt-1.5 font-display text-[26px] font-semibold leading-snug text-ink md:text-[30px]">{title}</h1>
          <p className="mt-2 font-display text-body-sm text-smoke">
            {exams.length}문항 · 문항마다 정답과 선지별 해설
          </p>
          <Link
            href={`${listBase}/${exams[0].questionNo}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-carbon px-4 py-2 font-display text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            1번부터 풀기 <span aria-hidden>→</span>
          </Link>
        </header>
        <TrackExamSessionOverview
          subjectLabel={data.subject.label}
          year={Number(year)}
          source={source}
          exams={exams}
          hrefFor={(exam) => `${listBase}/${exam.questionNo}`}
        />
        {newer || older ? (
          <nav aria-label="다른 회차" className="mt-8 grid grid-cols-2 gap-3">
            {older ? (
              <Link href={sessionHref(older)} className="rounded-2xl border border-mist px-4 py-3 font-display text-body-sm hover:border-carbon">
                <span aria-hidden>←</span> {older.year}년{showSource ? ` ${older.sourceCode}` : ""}
              </Link>
            ) : (
              <span />
            )}
            {newer ? (
              <Link href={sessionHref(newer)} className="rounded-2xl border border-mist px-4 py-3 text-right font-display text-body-sm hover:border-carbon">
                {newer.year}년{showSource ? ` ${newer.sourceCode}` : ""} <span aria-hidden>→</span>
              </Link>
            ) : null}
          </nav>
        ) : null}
        <SimpleAppInstallStrip scope={track.communityScope} />
      </article>
    </div>
  );
}

/** 지문이 시험지 그림에 담긴 문항(공무원 영어·국어)은 발문 뒤에 그 지문 글을 붙여 설명·구조화 데이터에 쓴다 */
function stemWithTranscript(exam: { stem?: string; passageText?: string; material?: { passageTextIsTranscript?: boolean } }) {
  const stem = exam.stem ?? "";
  const passage = exam.material?.passageTextIsTranscript ? exam.passageText?.trim() : "";
  return passage ? `${stem}\n\n${passage}` : stem;
}

export function trackExamDetailMetadata(
  track: ExamTrackConfig,
  api: TrackExamApi,
  subjectId: string,
  year: string,
  source: string,
  no: string,
) {
  const data = api.getSubject(subjectId);
  const exam = api.getExam(subjectId, Number(year), source, Number(no));
  const kind = examRenderKind(exam);
  if (!data || !exam || !kind) return {};
  const subjective = kind === "subjective";
  return buildPageMetadata({
    title: `${exam.year}년 ${trackSessionSubjectName(track.label, exam.sourceCode, data.subject.label)} ${exam.questionNo}번 기출문제 해설`,
    description: buildExamPageDescription({
      category: exam.category,
      stem: subjective ? [exam.prompt, exam.passage].filter(Boolean).join(" ") : stemWithTranscript(exam),
      correctChoice: exam.correctChoice,
      correctChoices: exam.correctChoices,
      explanationSummary: subjective
        ? (exam.blanks ?? [])
            .map((blank) => `${blank.label} ${blank.answer}`)
            .join(", ")
        : exam.explanationSummary,
      items: exam.items,
    }),
    path: `${track.basePath}/exam/${subjectId}/${exam.year}/${exam.sourceCode}/${exam.questionNo}`,
  });
}

export async function TrackExamDetailPage({
  track,
  api,
  subjectId,
  year,
  source,
  no,
}: {
  track: ExamTrackConfig;
  api: TrackExamApi;
  subjectId: string;
  year: string;
  source: string;
  no: string;
}) {
  const data = api.getSubject(subjectId);
  const exam = api.getExam(subjectId, Number(year), source, Number(no));
  const renderKind = examRenderKind(exam);
  if (!data || !exam || !renderKind) notFound();
  const isSubjective = renderKind === "subjective";
  const session = data.exams
    .filter((item) => item.year === Number(year) && item.sourceCode === source)
    .sort((a, b) => a.questionNo - b.questionNo);
  const position = session.findIndex((item) => item.questionNo === exam.questionNo);
  const previous = position > 0 ? session[position - 1] : null;
  const next = position >= 0 && position < session.length - 1 ? session[position + 1] : null;
  const listBase = `${track.basePath}/exam/${subjectId}/${exam.year}/${encodeURIComponent(exam.sourceCode)}`;
  const detailPath = `${listBase}/${exam.questionNo}`;
  const proAccess = { path: detailPath, offers: pcQuestionOffers(detailPath) };
  const storageSubject = `${track.communityScope}:${subjectId}:${source}`;
  const memoSubject = examMemoSubjectKey(track.communityScope, subjectId, source);
  const title = `${year}년 ${source} ${data.subject.label} ${exam.questionNo}번 기출문제 해설`;
  const canonicalPath = `${track.basePath}/exam/${subjectId}/${exam.year}/${exam.sourceCode}/${exam.questionNo}`;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "홈", path: "/" },
    { name: track.label, path: track.basePath },
    { name: data.subject.label, path: `${track.basePath}/exam/${subjectId}` },
    { name: `${year}년 ${source}`, path: `${track.basePath}/exam/${subjectId}/${year}/${source}` },
    { name: `${exam.questionNo}번`, path: canonicalPath },
  ]);
  const questionText = isSubjective
    ? [exam.prompt, exam.passage].filter(Boolean).join("\n")
    : stemWithTranscript(exam);
  const quizJsonLd = buildExamQuizJsonLd({
    title,
    description: questionText,
    path: canonicalPath,
    subjectLabel: data.subject.label,
    year: exam.year,
    questionNo: exam.questionNo,
    stem: questionText,
    choices: exam.items.map((item) => ({
      label: item.label || item.key,
      text: item.text,
      key: item.key,
    })),
    correctChoice: String(exam.correctChoice ?? ""),
    correctChoices: exam.correctChoices,
    educationalLevel: track.educationalLevel,
    aboutName: `${track.aboutName} ${data.subject.label}`,
  });
  const verifiedSources = track.id === "housing" ? housingExplanationSources(exam.id) : {};
  const glossaryByChoice = await examGlossaryTerms(track.communityScope, exam.id, exam.items, exam.vocab);
  const seoQuestion = {
    ...exam,
    items: exam.items.map((item) => ({ ...item, sources: [...(item.sources ?? []), ...(verifiedSources[item.key] ?? [])] })),
    comboChoices: toExamOxCombos(exam.comboChoices, exam.correctChoice),
  };
  const { passageLead, passageLabel } = getTrackQuestionPresentation(exam);
  const paper = mullyuPaper(exam.id);
  const reading = isSubjective ? undefined : readingSource(exam.id, paper ?? exam.material);
  return (
    <div className="bg-white px-4 py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {quizJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(quizJsonLd) }}
        />
      ) : null}
      <article className="mx-auto max-w-4xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <BackLink
              href={`${track.basePath}/exam/${subjectId}`}
            >
              {data.subject.label} 연도 선택
            </BackLink>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <BookmarkButton subject={storageSubject} year={exam.year} questionNo={exam.questionNo} loginNext={detailPath} />
          </div>
        </div>
        <ExamQuestionJumpBar
          questionNos={session.map((item) => item.questionNo)}
          current={exam.questionNo}
          hrefBase={listBase}
        />
        <header className="mt-4 rounded-2xl border border-mist bg-white p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <p className="font-display text-[13px] font-semibold text-electric-blue">
              {data.subject.label} · {year}년 {source}
            </p>
            {exam.category ? (
              <span className="rounded-full bg-snow px-2.5 py-0.5 font-display text-[12px] text-smoke">
                {exam.category}
              </span>
            ) : null}
            {exam.subcategory && exam.subcategory !== exam.category ? (
              <span className="rounded-full bg-snow px-2.5 py-0.5 font-display text-[12px] text-smoke">
                {exam.subcategory}
              </span>
            ) : null}
            </div>
          </div>
          <div className="mt-5">
            <ExamSubjectNotice notice={exam.notice} className="mb-4" />
            {reading ? <TrackPrompt source={reading} exam={exam} /> : <>
<QuestionStem
              stem={(isSubjective ? exam.prompt : exam.stem) ?? ""}
              questionNo={exam.questionNo}
              renderBox={passageLead.length === 0}
              underlines={exam.underlines ?? null}
              keepLineBreaks={exam.keepStemLines}
              subject={subjectId}
            />
            <ExamStructuredMaterials table={exam.table} stemTail={exam.stemTail} />
          </>}
          </div>
        </header>
        <div className="mt-6 web-question-layout">
          {isSubjective ? (
            <>
              <SubjectivePassage passage={exam.passage} />
              <ExamSeoExplanationDetails
                subject={storageSubject}
                year={exam.year}
                questionNo={exam.questionNo}
              >
                <SubjectiveAnswer
                  year={exam.year}
                  questionNo={exam.questionNo}
                  subjectLabel={data.subject.label}
                  prompt={exam.prompt}
                  blanks={exam.blanks}
                  examId={exam.id}
                  explanation={exam.explanation}
                  explanationVersion={exam.explanationVersion}
                  legalSources={exam.legalSources}
                  scope={track.communityScope}
                />
              </ExamSeoExplanationDetails>
            </>
          ) : (
            <>
              {!reading && <ExamMaterialFigure material={exam.material} questionNo={exam.questionNo} transcript={exam.passageText} />}
              <ExamTrackQuestion
          originalPromptRendered={Boolean(reading)}
                exam={exam}
                passageLead={passageLead}
                passageLabel={passageLabel}
                subjectLabel={data.subject.label}
                storageSubject={storageSubject}
                revealSubject={storageSubject}
              />
              {hasExamQuestionSeoExplanations(seoQuestion) ? <ExamSeoExplanationDetails
                subject={storageSubject}
                year={exam.year}
                questionNo={exam.questionNo}
                externallyToggled
                practice={{ question: detailPath, features: pcQuestionFeatures(detailPath) }}
                overview={buildExplanationOverview(
                  seoQuestion,
                  data.subject.label,
                  trackHidesExamSourceLabel(track.id) ? undefined : exam.sourceCode,
                )}
              >
                {track.id === "english" && exam.translation ? (
                  <section className="mb-6 rounded-[var(--radius-buttons)] border border-mist/70 px-4 py-3">
                    <h3 className="font-display text-body-sm font-semibold text-ink">지문 해석</h3>
                    <p className="mt-2 whitespace-pre-line font-system text-[length:var(--text-body-sm)] leading-[1.8] text-smoke">
                      {exam.translation}
                    </p>
                  </section>
                ) : null}
                <ExamQuestionSeoExplanations
                  question={seoQuestion}
                  subjectLabel={data.subject.label}
                  scope={track.communityScope}
                  glossaryPro={proAccess.offers.length ? proAccess : undefined}
                  notebookPro={proAccess.offers.length && pcQuestionHasNotebook(detailPath) ? proAccess : undefined}
                  glossaryByChoice={glossaryByChoice}
                  embedded
                />
              </ExamSeoExplanationDetails> : null}
              {track.id === "english" ? <EnglishPassageNotes exam={exam} showTranslation={false} /> : null}
            </>
          )}
        </div>
        <nav aria-label="이전·다음 문제" className="web-question-nav mt-8 grid grid-cols-2 gap-3">
          {previous ? (
            <Link
              href={`${listBase}/${previous.questionNo}`}
              aria-keyshortcuts={isSubjective ? undefined : "ArrowLeft"}
              className="rounded-2xl border border-mist px-4 py-3 font-display text-body-sm hover:border-carbon"
            >
              <QuestionNavLabel direction="previous" questionNo={previous.questionNo} />
            </Link>
          ) : (
            <span />
          )}
          <span className="web-question-nav-grade-slot" aria-hidden />
          {next ? (
            <Link
              href={`${listBase}/${next.questionNo}`}
              aria-keyshortcuts={isSubjective ? undefined : "ArrowRight"}
              className="rounded-2xl border border-mist px-4 py-3 text-right font-display text-body-sm hover:border-carbon"
            >
              <QuestionNavLabel direction="next" questionNo={next.questionNo} />
            </Link>
          ) : null}
        </nav>
        <div className="mt-8">
          <QuestionMemoPanel
            subject={memoSubject}
            year={exam.year}
            questionNo={exam.questionNo}
            loginNext={detailPath}
          />
        </div>
        <SimpleAppInstallStrip scope={track.communityScope} />
      </article>
    </div>
  );
}
