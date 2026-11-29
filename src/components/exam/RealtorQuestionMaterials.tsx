import { ExamReferenceList } from "@/components/exam/ExamReferenceList";
import { ExamStructuredMaterials } from "@/components/exam/ExamStructuredMaterials";
import { QuestionStem } from "@/components/exam/QuestionStem";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { RealestateOriginalMaterial } from "@/lib/realestate-original-exam-materials";

export function RealtorQuestionMaterials({
  question,
  original,
}: {
  question: ExamQuestion;
  original?: RealestateOriginalMaterial;
}) {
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
