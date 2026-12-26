import { ChristmasCharm } from "@/components/holiday/Christmas";
import { ExamMaterialFigure } from "@/components/exam/ExamMaterialFigure";
import type { RealestateOriginalMaterial } from "@/lib/realestate-original-exam-materials";
import { BOX_LABEL_AT_START, parseQuestionStem } from "@/lib/exam-stem";
import { prepareRealestateStem, realestateStemHasBoxes } from "@/lib/realestate-stem-layout";
import { RealestateStemView } from "@/components/exam/RealestateStemView";
import { plainStudyText } from "@/lib/study-text";
import {
  inlineBoxStartOffset,
  renderUnderlinedText,
  type UnderlineRange,
} from "@/lib/underlined-text";

function StemHeading({
  questionNo,
  text,
  className,
  underlines,
  baseOffset = 0,
}: {
  questionNo?: number;
  text: string;
  className: string;
  underlines?: readonly UnderlineRange[] | null;
  baseOffset?: number;
}) {
  const body = renderUnderlinedText(text, underlines, baseOffset);
  if (questionNo == null) {
    return <h1 className={`break-keep [overflow-wrap:break-word] ${className}`}><ChristmasCharm index={0} />{body}</h1>;
  }

  return (
    <h1 className={`flex gap-x-2 break-keep [overflow-wrap:break-word] ${className}`}>
      <span className="shrink-0 select-none tabular-nums"><ChristmasCharm index={questionNo} />{questionNo}.</span>
      <span className="min-w-0 flex-1 whitespace-pre-line">{body}</span>
    </h1>
  );
}

/**
 * 보기 줄을 상자 단위로 묶는다. 「< 보기 1 >」·「< 보기 2 >」처럼 이름이 둘이면
 * 상자도 둘이다 — 시험지가 그렇게 생겼고, 한 상자에 몰아넣으면 어디까지가
 * 1번 묶음인지 읽는 사람이 세어야 한다.
 */
export function toBoxGroups(boxLines: string[]): { label: string | null; lines: string[] }[] {
  const groups: { label: string | null; lines: string[] }[] = [];
  for (const line of boxLines) {
    const trimmed = line.trim();
    if (BOX_LABEL_AT_START.test(trimmed)) {
      // 꺾쇠는 남기고 안쪽 공백만 고른다 — `<보기 1>` 과 `< 보기 1 >` 이 섞여 있다.
      groups.push({ label: `< ${trimmed.replace(/^<\s*|\s*>$/g, "").replace(/\s+/g, " ")} >`, lines: [] });
      continue;
    }
    if (groups.length === 0) groups.push({ label: null, lines: [] });
    groups[groups.length - 1].lines.push(trimmed);
  }
  return groups.filter((group) => group.lines.length > 0);
}

export function QuestionStem({
  stem,
  questionNo,
  /**
   * 보기 상자를 여기서 그리지 않는다. 「모두 몇 개인가」 문항처럼 도입부와 ㉠~㉤ 이
   * 한 문장으로 이어질 때는 지문 바로 위(ExamOxQuestion)에서 함께 그려야 끊겨 보이지 않는다.
   */
  renderBox = true,
  /** 공무원 영어 — stem 기준 밑줄 구간 */
  underlines = null,
  /**
   * 발문 첫 줄이 물음이고 그 뒤 줄이 자료 상자 한 줄씩이다(감정평가사 — 변환기가 앱 material_lines 를
   * 줄로 붙인 문항). 짐작해 나누지 않고 그 줄 그대로 상자에 넣는다. 짐작하면 「Y=C+I+X−M / C=… / I=…」
   * 같은 ○ 없는 모형 식이 한 줄로 이어 붙고, 물음 뒤 「(단, …)」 단서가 상자로 들어갔다.
   */
  keepLineBreaks = false,
  subject,
  originalMaterial,
}: {
  stem: string;
  questionNo?: number;
  renderBox?: boolean;
  underlines?: readonly UnderlineRange[] | null;
  keepLineBreaks?: boolean;
  subject?: string;
  originalMaterial?: RealestateOriginalMaterial;
}) {
  // 밑줄 offset 는 원문 기준이다. * 각주 표시를 지우면 자리가 밀리므로
  // 밑줄이 있는 문항에서는 원문을 그대로 쓴다.
  const cleanStem = underlines?.length ? stem : plainStudyText(stem);
  if (
    subject === "realestate" &&
    renderBox &&
    !underlines?.length &&
    !keepLineBreaks &&
    realestateStemHasBoxes(prepareRealestateStem(cleanStem))
  ) {
    return (
      <>
        <ChristmasCharm index={questionNo ?? 0} />
        <RealestateStemView stem={cleanStem} questionNo={questionNo} tone="exam" />
      </>
    );
  }
  const stemLines = keepLineBreaks ? cleanStem.split("\n") : null;
  const parsed = stemLines
    ? {
        intro: stemLines[0]!.trim(),
        boxLines: stemLines.slice(1).map((line) => line.trim()).filter(Boolean),
        boxSections: undefined as
          | { title: string | null; lines: string[] }[]
          | undefined,
      }
    : parseQuestionStem(cleanStem);
  const { intro, boxSections } = parsed;
  if (originalMaterial && questionNo != null) {
    const suffix = originalMaterial.promptSuffix;
    const prompt = suffix && !intro.includes(suffix) ? `${intro} ${suffix}` : intro;
    const transcript = suffix
      ? parsed.boxLines.map((line) => line.startsWith(suffix) ? line.slice(suffix.length).trim() : line)
      : parsed.boxLines;
    return (
      <>
        <StemHeading
          questionNo={questionNo}
          text={prompt}
          className="mb-4 max-w-3xl font-display text-body-lg font-normal leading-relaxed text-ink"
          underlines={underlines}
        />
        <div className="mx-auto min-w-0 w-full max-w-[40rem]" data-original-exam-material>
          <ExamMaterialFigure material={originalMaterial.figure} questionNo={questionNo} />
        </div>
        {transcript.some(Boolean) ? (
          <ul className="sr-only">
            {transcript.filter(Boolean).map((line, index) => <li key={index}>{line}</li>)}
          </ul>
        ) : null}
      </>
    );
  }
  // 공무원 영어 문장 삽입·순서 배열 — 주어진 문장·글은 지문 첫 문단이다. 시험지처럼 따로 된 상자에 둔다.
  let boxLines = parsed.boxLines;
  let givenFirst = false;
  if (/주어진 (문장|글)/.test(intro) && boxLines.length > 0) {
    const first = boxLines[0]!;
    const cut = first.indexOf("\n\n");
    if (cut > 0) {
      boxLines = [first.slice(0, cut).trim(), first.slice(cut).trim(), ...boxLines.slice(1)];
      givenFirst = true;
    }
  }
  const headingClass =
    "mb-8 max-w-3xl font-display text-body-lg font-normal leading-relaxed text-ink";

  if (!renderBox && boxLines.length > 0) {
    return (
      <StemHeading
        questionNo={questionNo}
        text={intro}
        className={`${headingClass} whitespace-pre-line`}
        underlines={underlines}
      />
    );
  }

  if (boxLines.length === 0) {
    return (
      <StemHeading
        questionNo={questionNo}
        text={cleanStem}
        className={`${headingClass} whitespace-pre-line`}
        underlines={underlines}
      />
    );
  }

  // 물음표 뒤 지문을 한 덩이로 박스에 넣은 경우(영어 독해·어휘) — 밑줄을 그 지문에 맞춘다.
  const proseBoxStart =
    underlines?.length && boxLines.length === 1
      ? inlineBoxStartOffset(cleanStem)
      : null;
  const proseBox =
    proseBoxStart != null &&
    boxLines[0] === cleanStem.slice(proseBoxStart).replace(/\s+$/, "");
  // 자료 줄 안의 밑줄(「밑줄 친 (ㄱ)」) — 줄마다 원문 안 자리를 앞에서부터 찾아 밑줄 offset 를 옮긴다.
  // 상자로 나눌 때 글자를 바꾼 줄(「o 」→「○ 」)은 못 찾으면 밑줄 없이 그린다.
  // 시험지처럼 (가)·(나) 상자와 ㉠·㉡ 상자가 나뉘면 boxSections 를 그대로 쓴다.
  const groups =
    boxSections && boxSections.length > 1
      ? boxSections.map((section) => ({
          label: section.title,
          lines: section.lines,
        }))
      : givenFirst
        ? [
            { label: null, lines: [boxLines[0]!] },
            ...toBoxGroups(boxLines.slice(1)),
          ]
        : toBoxGroups(boxLines);
  const lineOffsets: (number | null)[][] = [];
  let lineCursor = intro.length;
  for (const group of groups) {
    const offsets: (number | null)[] = [];
    for (const line of group.lines) {
      const trimmed = line.trim();
      const at = underlines?.length && !proseBox ? cleanStem.indexOf(trimmed, lineCursor) : -1;
      offsets.push(at >= 0 ? at : null);
      if (at >= 0) lineCursor = at + trimmed.length;
    }
    lineOffsets.push(offsets);
  }

  return (
    <>
      {(intro || questionNo != null) && (
        <StemHeading
          questionNo={questionNo}
          text={intro}
          className="mb-4 max-w-3xl font-display text-body-lg font-normal leading-relaxed text-ink"
          underlines={underlines}
          baseOffset={0}
        />
      )}
      {groups.map((group, gi) => (
        <fieldset
          key={gi}
          className={`min-w-0 rounded-[var(--radius-cards)] border-carbon px-5 pb-4 last:mb-8 ${
            givenFirst && gi === 0 ? "mb-4 border-2" : "mb-8 border"
          }`}
        >
          {group.label ? (
            <legend className="mx-auto px-3 text-center font-display text-body-sm font-medium text-smoke">
              {group.label}
            </legend>
          ) : null}
          <div className={group.label ? "pt-2" : "pt-4"}>
            {group.lines.map((line, i) => {
              const trimmed = line.trim();
              const isSubItem =
                trimmed.startsWith("-") ||
                /^[가-힣]\.\s/.test(trimmed) ||
                /^[ㄱ-ㅎ]\.\s/.test(trimmed);
              const isNote = trimmed.startsWith("※");
              const isJamoItem = /^[ㄱ-ㅎ]\.\s/.test(trimmed);
              const lineOffset =
                proseBox && proseBoxStart != null && gi === 0 && i === 0
                  ? proseBoxStart
                  : (lineOffsets[gi]?.[i] ?? null);
              return (
                <p
                  key={i}
                  className={`whitespace-pre-line break-keep [overflow-wrap:break-word] font-display leading-relaxed ${
                    isJamoItem
                      ? "mt-1.5 text-body text-ink first:mt-0"
                      : isSubItem
                        ? "ml-4 mt-1 text-body-sm text-smoke"
                        : isNote
                          ? "mt-2 text-body-sm text-smoke"
                          : "mt-2 text-body text-ink first:mt-0"
                  }`}
                >
                  {lineOffset != null
                    ? renderUnderlinedText(trimmed, underlines, lineOffset)
                    : trimmed}
                </p>
              );
            })}
          </div>
        </fieldset>
      ))}
    </>
  );
}
