import { itemsRepeatComboChoices } from "@/lib/daily-challenge/presentation";
import { ReadingPrompt } from "./ReadingPrompt";
import { readingSource, splitReadingStem } from "@/lib/exam-track/reading";
import { parseQuestionStem } from "@/lib/exam-stem";
import { ExamReferenceList } from "@/components/exam/ExamReferenceList";
import { ExamStructuredMaterials } from "@/components/exam/ExamStructuredMaterials";
import { QuestionStem } from "@/components/exam/QuestionStem";
import type { ExamQuestion } from "@/lib/exam-questions";
import { realtorReadingSource, type RealestateOriginalMaterial } from "@/lib/realestate-original-exam-materials";

export function originalShowsItems(question: ExamQuestion, original?: RealestateOriginalMaterial) {
  if (original) return original.includesItemLabels;
  const id = [question.subject, question.year, "q" + question.questionNo].join("-");
  return Boolean(question.comboChoices?.length && !itemsRepeatComboChoices(question.items, question.comboChoices) && readingSource(id));
}

export function RealtorQuestionMaterials({
  question,
  original,
}: {
  question: ExamQuestion;
  original?: RealestateOriginalMaterial;
}) {
  const id = [question.subject, question.year, "q" + question.questionNo].join("-");
  const source = original?.figure
    ? realtorReadingSource(original)
    : readingSource(id);
  const { intro: parsed, boxLines } = parseQuestionStem(question.stem);
  const intro = source?.cut ? splitReadingStem(question.stem, source)[0] : parsed;
  const suffix = original?.promptSuffix;
  const title = suffix && !intro.includes(suffix) ? [intro, suffix].join(" ") : intro;
  const includesItems = originalShowsItems(question, original);
  const hasText = source?.full || source?.cut || boxLines.some(Boolean) || question.leadEntries?.length || question.table || includesItems;
  if (source && !original?.choiceImages && (source.full || title)) {
    return <ReadingPrompt key={id} source={source} number={question.questionNo}
      heading={!source.full && <QuestionStem stem={title} questionNo={question.questionNo} />}>
      {hasText ? <>
        <QuestionStem stem={question.stem} questionNo={question.questionNo} />
        {question.leadEntries?.length ? <ExamReferenceList entries={question.leadEntries} heading="시장 유형" /> : null}
        <ExamStructuredMaterials table={question.table} />
        {includesItems && <div className="reading-passage space-y-2">
          {question.items.map(item => <p key={item.key}>{item.label} {item.text}</p>)}
        </div>}
      </> : null}
    </ReadingPrompt>;
  }
  return (
    <>
      <QuestionStem stem={question.stem} questionNo={question.questionNo} originalMaterial={original} />
      {question.leadEntries?.length ? (
        <div className={original ? "sr-only" : "mb-6"}>
          <ExamReferenceList entries={question.leadEntries} heading="시장 유형" />
        </div>
      ) : null}
      {question.table ? (
        original ? (
          <div className="sr-only"><ExamStructuredMaterials table={question.table} /></div>
        ) : <ExamStructuredMaterials table={question.table} />
      ) : null}
      {original?.includesItemLabels ? (
        <ul className="sr-only">
          {question.items.map((item) => <li key={item.key}>{item.label} {item.text}</li>)}
        </ul>
      ) : null}
    </>
  );
}
