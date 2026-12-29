"use client";

import { ReadingPrompt } from "@/components/exam/ReadingPrompt";
import { splitReadingStem } from "@/lib/exam-track/reading";
import Image from "next/image";
import { DailyQuestionStem } from "@/components/daily/DailyQuestionStem";
import { OriginalExamChoiceHeader, OriginalExamChoiceImage } from "@/components/exam/OriginalExamChoiceImage";
import { ExamMaterialFigure } from "@/components/exam/ExamMaterialFigure";
import { ExamReferenceList } from "@/components/exam/ExamReferenceList";
import { ExamStructuredMaterials } from "@/components/exam/ExamStructuredMaterials";
import { ExamSubjectNotice } from "@/components/exam/ExamSubjectNotice";
import type {
  DailyChoice,
  DailyQuestionPresentation,
} from "@/lib/daily-challenge/types";
import { plainStudyText } from "@/lib/study-text";
import { renderStudyText } from "@/lib/underlined-text";
import { dailyFormulaExamId, getExamFormulaChoice } from "@/components/exam/formulas/examFormulaChoice";

export function DailyQuestionBody({
  stem,
  presentation,
  questionNo,
  heading = "h2",
  expandableFigures = true,
  subjectId,
}: {
  stem: string;
  presentation: DailyQuestionPresentation;
  questionNo: number;
  heading?: "h2" | "h3";
  expandableFigures?: boolean;
  subjectId?: string;
}) {
  // A daily set saved before the reading switch may only have the original material.
  const m = presentation.material;
  const original = presentation.original ?? (m?.originalPaper || m?.pdf || m?.passageTextIsTranscript
    ? { pictures: [m], full: m.originalPaper, text: undefined } : undefined);
  if (original) {
    const [title, details] = splitReadingStem(stem, original);
    const extra = !details && !presentation.passageText && !presentation.table && !presentation.promptItems.length ? original.text : undefined;
    const canRead = details || extra || presentation.passageText || presentation.passage || presentation.table ||
      presentation.tAccounts?.length || presentation.promptItems.length || presentation.leadEntries.length || presentation.stemTail;
    return <>
      <ExamSubjectNotice notice={presentation.notice} className="mt-4" />
      <ReadingPrompt key={original.pictures[0].image} source={original} number={questionNo} expandable={expandableFigures}
        heading={title && <DailyQuestionStem stem={title} heading={heading} subjectId={subjectId} underlines={presentation.underlines} />}>
        {canRead ? <DailyQuestionBody stem={stem} questionNo={questionNo} subjectId={subjectId} heading={heading}
          presentation={{ ...presentation, original: undefined, material: undefined, notice: undefined, originalChoiceHeader: undefined,
            passageText: presentation.passageText ?? extra }} /> : null}
      </ReadingPrompt>
      {presentation.originalChoiceHeader && <OriginalExamChoiceHeader image={presentation.originalChoiceHeader} compact />}
    </>;
  }
  const passages = [presentation.passage, presentation.passageText]
    .map((value) => value?.trim() ?? "")
    .filter((value, index, all) => value && all.indexOf(value) === index);

  return (
    <>
      <ExamSubjectNotice notice={presentation.notice} className="mt-4" />
      <DailyQuestionStem
        stem={stem}
        heading={heading}
        underlines={presentation.underlines}
        keepLineBreaks={presentation.keepStemLines}
        subjectId={subjectId}
      />
      {presentation.material?.figureFirst ? (
        <div className="mt-4">
          <ExamMaterialFigure
            material={presentation.material}
            questionNo={questionNo}
            expandable={expandableFigures}
            bare
          />
        </div>
      ) : null}
      <ExamStructuredMaterials
        table={presentation.table}
        tAccounts={presentation.tAccounts}
        stemTail={presentation.stemTail}
      />
      {passages.map((passage, index) => (
        <div
          key={index}
          className="mt-4 whitespace-pre-line rounded-2xl border border-[color:light-dark(#d7e3f4,var(--color-mist))] bg-white/85 px-4 py-3 text-[1.0625rem] leading-7 text-ink"
        >
          {plainStudyText(passage)}
        </div>
      ))}
      {presentation.material && !presentation.material.figureFirst ? (
        <div className="mt-4">
          <ExamMaterialFigure
            material={presentation.material}
            questionNo={questionNo}
            expandable={expandableFigures}
            bare
          />
        </div>
      ) : null}
      {presentation.leadEntries.length ? (
        <div className="mt-4">
          <ExamReferenceList
            entries={presentation.leadEntries}
            heading="시장 유형"
          />
        </div>
      ) : null}
      {presentation.promptItems.length ? (
        <fieldset className="mt-4 min-w-0 rounded-2xl border border-[color:light-dark(#d7e3f4,var(--color-mist))] bg-white/85 px-4 pb-4">
          <legend className="mx-auto px-3 text-center text-xs font-semibold text-fog">
            &lt; 보기 &gt;
          </legend>
          <div className="space-y-3 pt-2">
            {presentation.promptItems.map((item) => (
              <div
                key={item.key}
                className="flex gap-2 text-[1.0625rem] leading-7 text-ink"
              >
                <span className="shrink-0 font-semibold text-[color:light-dark(#0066D6,var(--color-carbon))]">
                  {item.label}
                </span>
                <div className="min-w-0 flex-1">
                  {item.text ? <p>{plainStudyText(item.text)}</p> : null}
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt={`${item.label} 보기 자료`}
                      width={1200}
                      height={900}
                      className="mt-2 h-auto max-h-[520px] w-auto max-w-full rounded-xl border border-[color:light-dark(#e6eef8,var(--color-mist))] bg-white object-contain"
                      sizes="(max-width: 640px) 100vw, 560px"
                    />
                  ) : null}
                  {item.translation ? (
                    <p className="mt-1 text-sm leading-6 text-fog">
                      {item.translation}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      ) : null}
      {presentation.referenceEntries.length ? (
        <div className="mt-4">
          <ExamReferenceList entries={presentation.referenceEntries} />
        </div>
      ) : null}
      {presentation.originalChoiceHeader ? <OriginalExamChoiceHeader image={presentation.originalChoiceHeader} compact /> : null}
      {presentation.choiceHeaders.length ? (
        <div
          className="mt-4 flex gap-3 rounded-xl bg-[color:light-dark(#f8fafc,var(--color-snow))] px-3 py-2 text-sm font-semibold text-fog sm:px-4"
          aria-label="선택지 열 제목"
        >
          <span className="w-6 shrink-0" aria-hidden />
          <div
            className="grid flex-1 gap-2 text-center"
            style={{
              gridTemplateColumns: `repeat(${presentation.choiceHeaders.length}, minmax(0, 1fr))`,
            }}
          >
            {presentation.choiceHeaders.map((header, index) => (
              <span key={`${header}-${index}`}>{header}</span>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}

export function DailyChoiceContent({
  choice,
  choiceHeaders = [],
  questionId = "",
}: {
  choice: DailyChoice;
  choiceHeaders?: string[];
  questionId?: string;
}) {
  if (choice.originalImage) return <OriginalExamChoiceImage image={choice.originalImage} alt={plainStudyText(choice.text)} />;
  const Formula = getExamFormulaChoice(dailyFormulaExamId(questionId), choice.key);
  const cells = choice.text.split("/").map((cell) => cell.trim());
  const showCells =
    choiceHeaders.length >= 2 && cells.length === choiceHeaders.length;

  if (Formula) {
    return (
      <div className="min-w-0 flex-1 text-ink">
        <span aria-label={choice.text}>
          <Formula />
        </span>
      </div>
    );
  }

  return (
    <div className="min-w-0 flex-1 break-words text-[1.0625rem] leading-7">
      {choice.text ? (
        showCells ? (
          <span
            className="grid gap-2 text-center"
            style={{
              gridTemplateColumns: `repeat(${choiceHeaders.length}, minmax(0, 1fr))`,
            }}
          >
            {cells.map((cell, index) => (
              <span key={`${cell}-${index}`}>{plainStudyText(cell)}</span>
            ))}
          </span>
        ) : (
          <span>{renderStudyText(choice.text, choice.underlines)}</span>
        )
      ) : null}
      {choice.image ? (
        <Image
          src={choice.image}
          alt={`${choice.label} 선택지 자료`}
          width={1200}
          height={900}
          className="mt-2 h-auto max-h-[420px] w-auto max-w-full rounded-xl border border-[color:light-dark(#e6eef8,var(--color-mist))] bg-white object-contain"
          sizes="(max-width: 640px) 100vw, 560px"
        />
      ) : null}
      {choice.translation ? (
        <p className="mt-1 text-sm leading-6 text-fog">
          {choice.translation}
        </p>
      ) : null}
    </div>
  );
}
