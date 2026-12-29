import { ExamStructuredMaterials, type ExamTAccount } from "@/components/exam/ExamStructuredMaterials";
import { QuestionStem } from "@/components/exam/QuestionStem";
import { ReadingPrompt } from "@/components/exam/ReadingPrompt";
import { splitReadingStem, type ReadingSource } from "@/lib/exam-track/reading";
import type { ExamTrackExam } from "@/lib/exam-track/types";
import { itemsRepeatComboChoices } from "@/lib/daily-challenge/presentation";
import { renderStudyText } from "@/lib/underlined-text";
import { plainStudyText } from "@/lib/study-text";

export function TrackPrompt({ source, exam }: { source: ReadingSource; exam: ExamTrackExam & { tAccounts?: ExamTAccount[] } }) {
  const stem = exam.stem ?? "";
  const [intro, detail] = splitReadingStem(stem, source);
  const passage = exam.passageText || source.text;
  const items = exam.comboChoices?.length && !itemsRepeatComboChoices(exam.items, exam.comboChoices) ? exam.items : [];
  const hasText = detail || passage || items.length || exam.table || exam.tAccounts?.length || exam.stemTail;
  return <ReadingPrompt key={exam.id} source={source} transcript={exam.passageText} number={exam.questionNo}
    heading={intro ? <QuestionStem stem={intro} questionNo={exam.questionNo} underlines={exam.underlines} /> : null}>
    {hasText ? <>
      <QuestionStem stem={stem} questionNo={exam.questionNo} underlines={exam.underlines} keepLineBreaks={exam.keepStemLines} />
      <ExamStructuredMaterials table={exam.table} tAccounts={exam.tAccounts} stemTail={exam.stemTail} />
      {passage && !stem.includes(passage) && <p className="reading-passage">{plainStudyText(passage)}</p>}
      {items.length > 0 && <div className="reading-passage space-y-2">
        {items.map(item => <p key={item.key}>{item.label} {renderStudyText(item.text ?? "", item.underlines)}</p>)}
      </div>}
    </> : null}
  </ReadingPrompt>;
}
