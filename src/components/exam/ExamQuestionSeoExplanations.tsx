import "@/styles/exam-explanation.css";
import { ChristmasCharm } from "@/components/holiday/Christmas";
import type { PcQuestionAccess } from "@/lib/pc-access/study-features";
import { CitedText } from "@/components/exam/CitedText";
import { ExplanationAiAction, ExplanationAppFeatures, ExplanationAppTools } from "@/components/exam/ExplanationAppFeatures";
import { ExamExplanationGlossary } from "@/components/exam/ExamExplanationGlossary";
import { ExplanationHistory } from "@/components/exam/ExplanationHistory";
import { appStoreLinksForScope } from "@/lib/constants";
import { buildExamItemAiPrompt } from "@/lib/ai-links";
import { communityScopeLabel } from "@/lib/exam-track/community";
import type { ChoiceGlossary } from "@/lib/exam-glossary";
import { ExplanationChoiceBadge } from "@/components/exam/ExamSeoExplanationDetails";
import { ExplanationSourceLinks } from "@/components/exam/ExplanationSourceLinks";
import { prepareExplanationSources, type AttachedExplanationSource } from "@/components/exam/ExamExplanationSources";
import type { CommunityScope } from "@/types/database";
import { CopyToClipboardButton } from "@/components/ui/CopyToClipboardButton";
import { plainCopyText, plainStudyText } from "@/lib/study-text";
import { renderStudyText, type UnderlineRange } from "@/lib/underlined-text";

export type SeoExplanationQuestion = {
  /** 해설 기록을 찾는 문항 id. 공인중개사 문항에는 없어 subject·year·questionNo 로 만든다 */
  id?: string;
  subject?: string;
  year: number;
  questionNo: number;
  stem?: string;
  round?: number;
  sourceCode?: string;
  category?: string;
  subcategory?: string;
  correctChoice?: string | number;
  /** 복수정답·전항정답 */
  correctChoices?: number[];
  examDate?: string;
  lawVersions?: Record<string, string>;
  explanationSummary?: string;
  items: {
    key: string;
    label?: string;
    text: string;
    answer?: string;
    explanation?: string;
    explanationVersion?: number;
    sources?: AttachedExplanationSource[];
    correction?: ChoiceCorrection;
    /** 선지 글 안 밑줄 자리 — 「밑줄 친 부분이 …」 문항(국어·영어) */
    underlines?: readonly UnderlineRange[];
  }[];
  comboChoices?: {
    no: number;
    label: string;
    text: string;
    isCorrect?: boolean;
    explanation?: string;
    explanationVersion?: number;
  }[];
};

export function hasExamQuestionSeoExplanations(question: SeoExplanationQuestion) {
  return Boolean(
    question.correctChoices?.length ||
    String(question.correctChoice ?? "").trim() ||
    question.explanationSummary?.trim() ||
    question.items.some(
      (item) =>
        (item.answer ?? "").trim() ||
        (item.explanation ?? "").trim()
    ) ||
    (question.comboChoices ?? []).some(
      (choice) =>
        typeof choice.isCorrect === "boolean" ||
        (choice.explanation ?? "").trim()
    )
  );
}

const REVISION_MARKER_RE = /【\s*개정반영\s*】|\[\s*개정반영\s*\]/;

function hasRevisionMarker(text: string | null | undefined) {
  return typeof text === "string" && REVISION_MARKER_RE.test(text);
}

export type ExplanationOverview = {
  subjectLabel: string;
  year: number;
  sourceLabel?: string;
  questionNo: number;
  category?: string;
  subcategory?: string;
  choiceExplanationCount: number;
  sourceCount: number;
  hasRevision: boolean;
  hasSummary: boolean;
};

/**
 * 정답을 미리 노출하지 않고 문항 해설의 실제 구성(선지 해설 수·법령/근거 수·개정반영 여부)만
 * 계산한다. 초기 렌더에서도 봄기출 자체 해설 구성과 출처 구분을 안내하기 위한 메타 정보다.
 */
export function buildExplanationOverview(
  question: SeoExplanationQuestion,
  subjectLabel: string,
  sourceLabel?: string,
): ExplanationOverview {
  const itemExplanations = question.items.filter((item) => Boolean(item.explanation?.trim()));
  const comboExplanations = (question.comboChoices ?? []).filter((choice) => Boolean(choice.explanation?.trim()));
  const choiceExplanationCount = itemExplanations.length + comboExplanations.length;
  const sourceCount = question.items.reduce((sum, item) => sum + (item.sources?.length ?? 0), 0);
  const hasSummary = Boolean(question.explanationSummary?.trim());
  const hasRevision =
    hasRevisionMarker(question.explanationSummary) ||
    itemExplanations.some((item) => hasRevisionMarker(item.explanation)) ||
    comboExplanations.some((choice) => hasRevisionMarker(choice.explanation));

  return {
    subjectLabel,
    year: question.year,
    sourceLabel: sourceLabel?.trim() || question.sourceCode?.trim() || undefined,
    questionNo: question.questionNo,
    category: question.category?.trim() || undefined,
    subcategory: question.subcategory?.trim() || undefined,
    choiceExplanationCount,
    sourceCount,
    hasRevision,
    hasSummary,
  };
}

function RevisionBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full border border-[#007AFF]/55 bg-[#007AFF]/14 px-2.5 py-0.5 text-[0.6875rem] font-extrabold tracking-tight text-[color:light-dark(#0066D6,var(--color-carbon))] dark:text-carbon"
      title="법령 개정이 반영된 해설입니다"
    >
      개정반영
    </span>
  );
}

function EvidenceCheck() {
  return (
    <svg aria-hidden className="size-[1em] shrink-0" viewBox="0 0 16 16" fill="none">
      <path d="m3.5 8.4 2.9 2.9 6.1-6.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type ChoiceCorrection = { wrong: string; right: string };

function ExplanationCard({
  label,
  choiceNumber,
  text,
  underlines,
  answer,
  explanation,
  sources = [],
  correction,
  glossary,
  choiceKey,
  glossaryPro,
  examDate,
  lawVersions,
  aiPrompt,
  hasApp,
  examId,
  historyKey = choiceKey,
  explanationVersion,
  strikeOld,
}: {
  label: string;
  choiceNumber?: number;
  text: string;
  underlines?: readonly UnderlineRange[];
  answer?: string;
  explanation?: string;
  sources?: AttachedExplanationSource[];
  correction?: ChoiceCorrection;
  glossary?: ChoiceGlossary;
  choiceKey: string;
  glossaryPro?: PcQuestionAccess;
  examDate?: string;
  lawVersions?: Record<string, string>;
  aiPrompt: string;
  hasApp: boolean;
  examId?: string;
  /** 해설 기록에서 이 선지를 찾는 열쇠. 조합 선지만 choiceKey 와 다르다 */
  historyKey?: string;
  explanationVersion?: number;
  strikeOld: boolean;
}) {
  const { body, links, hasEvidence } = prepareExplanationSources(explanation, sources, lawVersions);

  return (
    <li className="exam-explanation-card">
      <div className="mb-3 flex items-start gap-3">
        <ExplanationChoiceBadge label={label} choiceNumber={choiceNumber} />
        <p className="min-w-0 flex-1 font-display text-body-sm font-medium leading-relaxed text-ink">
          {renderStudyText(text, underlines)}
        </p>
        {answer ? (
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-display text-body-sm font-semibold ${
            answer === "O"
              ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-500/10 text-rose-800 dark:text-rose-300"
          }`}>
            <span className="sr-only">정오 </span>{answer}
          </span>
        ) : null}
      </div>
      {correction ? (
        <div className="mb-3 rounded-xl border border-mist bg-snow px-3 py-2 text-body-sm">
          <span className="mr-2 font-semibold text-ink">바르게</span>
          <del className="text-smoke">{correction.wrong}</del>
          <span aria-hidden className="mx-1.5 text-fog">→</span>
          <strong className="text-carbon">{correction.right}</strong>
        </div>
      ) : null}
      {explanation?.trim() ? (
        <>
          <div className="exam-explanation-eyebrow">
            {hasEvidence ? (
              <span className="exam-explanation-source-badge">
                <EvidenceCheck /> 확실한 근거가 있는 해설
              </span>
            ) : (
              <span className="text-smoke">해설</span>
            )}
            <ExplanationHistory examId={examId} itemKey={historyKey} label={`선지 ${label}`} version={explanationVersion} />
          </div>
          {body ? (
            <p className="exam-explanation-copy">
              <CitedText text={body} examDate={examDate} lawVersions={lawVersions} glossaryTerms={glossary?.terms} strikeOld={strikeOld} />
            </p>
          ) : null}
        </>
      ) : null}
      {links.length > 0 ? <ExplanationSourceLinks sources={links} /> : null}
      <ExamExplanationGlossary glossary={glossary} hasApp={hasApp} choice={choiceKey} pro={glossaryPro} />
      <div className="exam-explanation-actions"><ExplanationAiAction prompt={aiPrompt} /></div>
    </li>
  );
}

/** 해설 본문은 채점 전에도 서버 HTML에 포함한다. */
export function ExamQuestionSeoExplanations({
  question,
  subjectLabel,
  embedded = false,
  scope = "real_estate",
  glossaryByChoice = {},
  glossaryPro,
  notebookPro,
  showNotebook = true,
  pickedChoice,
}: {
  question: SeoExplanationQuestion;
  subjectLabel: string;
  /** details 등 상위 래퍼 안에 넣을 때 바깥 여백·구분선 제거 */
  embedded?: boolean;
  scope?: CommunityScope;
  glossaryByChoice?: Record<string, ChoiceGlossary>;
  glossaryPro?: PcQuestionAccess;
  notebookPro?: PcQuestionAccess;
  showNotebook?: boolean;
  pickedChoice?: string;
}) {
  const links = appStoreLinksForScope(scope);
  // 개정 전 글에 줄을 긋는 것은 공인중개사 앱뿐이다(CitedText)
  const strikeOld = scope === "real_estate";
  const hasApp = Boolean(links.ios || links.android);
  const examId = question.id ?? (question.subject ? `${question.subject}-${question.year}-${question.questionNo}` : undefined);
  const summary = question.explanationSummary?.trim() ?? "";
  const comboChoices = question.comboChoices ?? [];
  /*
   * 「모두 몇 개인가」 유형에서 ①0개·②1개… 자체에는 배울 것이 없다. 어느 것이
   * 답인지는 위의 「정답: N번」이 이미 말한다. 정작 읽어야 할 것은 지문 ㉠~㉣의
   * 해설이므로 **자기 해설을 가진 선택지만** 덧붙인다.
   * (선택지에 해설을 달아 둔 문항이 86개 있어 목록 자체를 버리지는 않는다.)
   */
  const comboWithExplanation = comboChoices.filter(
    (choice) => (choice.explanation ?? "").trim().length > 0
  );
  const itemsWithAnswerOrExpl = question.items.filter(
    (item) =>
      (item.answer ?? "").trim().length > 0 ||
      (item.explanation ?? "").trim().length > 0
  );
  const showRevisionBadge =
    hasRevisionMarker(summary) ||
    comboWithExplanation.some((c) => hasRevisionMarker(c.explanation)) ||
    itemsWithAnswerOrExpl.some((item) => hasRevisionMarker(item.explanation));

  const blocksForCopy: string[] = [];
  if (summary) {
    blocksForCopy.push(`해설 요약\n${plainCopyText(summary)}`);
  }
  const choiceNos = question.correctChoices?.length ? question.correctChoices : null;
  const single = String(question.correctChoice ?? "").trim();
  const correctChoice = choiceNos
    ? choiceNos.length > 1 && choiceNos.length === (comboChoices.length || question.items.length)
      ? "모든 번호(전항정답)"
      : `${choiceNos.join("·")}번`
    : single
      ? `${single}번`
      : "";
  const promptContext = {
    examLabel: communityScopeLabel(scope),
    subjectLabel,
    year: question.year,
    round: question.round,
    sessionLabel: question.sourceCode,
    questionNo: question.questionNo,
    category: question.category ?? "",
    stem: [question.stem, ...(comboChoices.length ? question.items.map((item) => `${item.label ?? item.key} ${item.text}`) : [])]
      .filter(Boolean).map((text) => plainStudyText(text!)).join("\n"),
    correctChoice: choiceNos?.join("·") ?? single,
  };
  if (correctChoice) {
    blocksForCopy.push(`정답\n${correctChoice}`);
  }
  for (const item of itemsWithAnswerOrExpl) {
    blocksForCopy.push(
      [
        `${item.label ?? item.key} ${plainStudyText(item.text)}`,
        item.answer ? `정답: ${item.answer}` : "",
        item.explanation
          ? `해설: ${plainCopyText(item.explanation)}`
          : "",
      ].filter(Boolean).join("\n")
    );
  }
  for (const choice of comboWithExplanation) {
    blocksForCopy.push(
      [
        `${choice.label} ${plainStudyText(choice.text)}`,
        typeof choice.isCorrect === "boolean"
          ? choice.isCorrect
            ? "정답: O"
            : "정답: X"
          : "",
        `해설: ${plainCopyText(choice.explanation ?? "")}`,
      ].filter(Boolean).join("\n")
    );
  }

  if (!hasExamQuestionSeoExplanations(question)) {
    return null;
  }

  const copyText = [
    `${question.year}년 ${subjectLabel} ${question.questionNo}번 해설`,
    ...blocksForCopy,
  ].join("\n\n");

  return (
    <section
      className={
        embedded
          ? "pt-4"
          : "mt-10 border-t border-mist/60 pt-8"
      }
      aria-label="문항 해설"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="font-display text-subheading font-semibold text-ink">
            <ChristmasCharm index={question.questionNo + 15} />{question.year}년 {subjectLabel} {question.questionNo}번 해설
          </h2>
          {showRevisionBadge ? <RevisionBadge /> : null}
        </div>
        <CopyToClipboardButton text={copyText} label="해설 복사" event="exam_explanation_copy" />
      </div>

      <ExplanationAppFeatures links={links}>
        {correctChoice || pickedChoice ? (
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 font-display text-body-sm text-smoke">
            {correctChoice ? (
              <p className="flex items-center gap-2">
                정답 <strong className="rounded-full bg-snow px-3 py-1 font-semibold text-ink">{correctChoice}</strong>
              </p>
            ) : null}
            {pickedChoice ? (
              <p className="flex items-center gap-2">
                내 선택 <strong className="rounded-full bg-snow px-3 py-1 font-semibold text-ink">{pickedChoice}</strong>
              </p>
            ) : null}
          </div>
        ) : null}

        {summary ? (
          <div className="exam-explanation-notebook mb-5 px-4 py-3">
            <p className="font-display text-body-sm font-semibold text-ink">해설 요약</p>
            <p className="exam-explanation-copy mt-2">
              <CitedText text={summary} examDate={question.examDate} lawVersions={question.lawVersions} strikeOld={strikeOld} />
            </p>
          </div>
        ) : null}

        {itemsWithAnswerOrExpl.length > 0 ? (
          <ol className="space-y-4">
            {itemsWithAnswerOrExpl.map((item) => (
              <ExplanationCard
                strikeOld={strikeOld}
                key={item.key}
                label={item.label ?? item.key}
                choiceNumber={comboChoices.length ? undefined : Number(item.key)}
                text={item.text}
                underlines={item.underlines}
                answer={item.answer}
                explanation={item.explanation}
                sources={item.sources}
                correction={item.correction}
                glossary={glossaryByChoice[item.key]}
                choiceKey={item.key}
                examId={examId}
                explanationVersion={item.explanationVersion}
                glossaryPro={glossaryPro}
                aiPrompt={buildExamItemAiPrompt({
                  ...promptContext,
                  item: { ...item, label: item.label ?? item.key, answer: item.answer ?? "" },
                })}
                examDate={question.examDate}
                lawVersions={question.lawVersions}
                hasApp={hasApp}
              />
            ))}
          </ol>
        ) : null}

        {comboWithExplanation.length > 0 ? (
          <ol className={`space-y-4 ${itemsWithAnswerOrExpl.length > 0 ? "mt-4" : ""}`}>
            {comboWithExplanation.map((choice) => (
              <ExplanationCard
                strikeOld={strikeOld}
                key={choice.no}
                label={choice.label}
                choiceNumber={choice.no}
                text={choice.text}
                answer={typeof choice.isCorrect === "boolean" ? (choice.isCorrect ? "O" : "X") : undefined}
                explanation={choice.explanation}
                glossary={glossaryByChoice[String(choice.no)]}
                choiceKey={String(choice.no)}
                examId={examId}
                historyKey={`@combo-${choice.no}`}
                explanationVersion={choice.explanationVersion}
                glossaryPro={glossaryPro}
                aiPrompt={buildExamItemAiPrompt({
                  ...promptContext,
                  item: { ...choice, key: String(choice.no), answer: typeof choice.isCorrect === "boolean" ? (choice.isCorrect ? "O" : "X") : "" },
                })}
                examDate={question.examDate}
                lawVersions={question.lawVersions}
                hasApp={hasApp}
              />
            ))}
          </ol>
        ) : null}
        <ExplanationAppTools showNotebook={showNotebook} notebookPro={notebookPro} noteTitle={question.subcategory || question.category || subjectLabel} questionPrompt={itemsWithAnswerOrExpl.length + comboWithExplanation.length === 0
          ? [`${subjectLabel} ${question.year}년 ${question.questionNo}번 기출을 설명해 주세요.`, question.stem, plainCopyText(summary)].filter(Boolean).join("\n\n")
          : undefined} />
      </ExplanationAppFeatures>
    </section>
  );
}
