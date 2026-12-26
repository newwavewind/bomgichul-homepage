import { parseQuestionStem } from "@/lib/exam-stem";
import { toBoxGroups } from "@/components/exam/QuestionStem";
import { prepareRealestateStem, realestateStemHasBoxes } from "@/lib/realestate-stem-layout";
import { RealestateStemView } from "@/components/exam/RealestateStemView";
import { plainStudyText } from "@/lib/study-text";
import {
  renderUnderlinedText,
  type UnderlineRange,
} from "@/lib/underlined-text";

export function DailyQuestionStem({
  stem,
  heading = "h2",
  underlines,
  keepLineBreaks = false,
  subjectId,
}: {
  stem: string;
  heading?: "h2" | "h3";
  underlines?: readonly UnderlineRange[] | null;
  keepLineBreaks?: boolean;
  subjectId?: string;
}) {
  const cleanStem = underlines?.length ? stem : plainStudyText(stem);
  if (
    subjectId === "realestate" &&
    !underlines?.length &&
    !keepLineBreaks &&
    realestateStemHasBoxes(prepareRealestateStem(cleanStem))
  ) {
    return <RealestateStemView stem={cleanStem} tone="daily" heading={heading} />;
  }
  const lines = keepLineBreaks ? cleanStem.split("\n") : null;
  const parsed = lines
    ? {
        intro: lines[0]?.trim() ?? "",
        boxLines: lines
          .slice(1)
          .map((line) => line.trim())
          .filter(Boolean),
      }
    : parseQuestionStem(cleanStem);
  const { intro } = parsed;
  // 공무원 영어 문장 삽입·순서 배열 — 주어진 문장·글(지문 첫 문단)은 따로 된 상자에 둔다.
  let boxLines = parsed.boxLines;
  let given: string | null = null;
  if (/주어진 (문장|글)/.test(intro) && boxLines.length > 0) {
    const cut = boxLines[0]!.indexOf("\n\n");
    if (cut > 0) {
      given = boxLines[0]!.slice(0, cut).trim();
      boxLines = [boxLines[0]!.slice(cut).trim(), ...boxLines.slice(1)];
    }
  }
  const Heading = heading;

  if (boxLines.length === 0) {
    return (
      <Heading className="mt-3 whitespace-pre-line break-keep [overflow-wrap:break-word] text-[1.0625rem] font-semibold leading-7 text-ink">
        {renderUnderlinedText(cleanStem, underlines)}
      </Heading>
    );
  }

  const groups = toBoxGroups(boxLines);
  const lineOffsets: number[][] = [];
  let lineCursor = intro.length;
  for (const group of groups) {
    const offsets: number[] = [];
    for (const line of group.lines) {
      const trimmed = line.trim();
      const offset = underlines?.length
        ? cleanStem.indexOf(trimmed, lineCursor)
        : -1;
      offsets.push(offset);
      if (offset >= 0) lineCursor = offset + trimmed.length;
    }
    lineOffsets.push(offsets);
  }

  return (
    <>
      <Heading className="mt-3 whitespace-pre-line break-keep [overflow-wrap:break-word] text-[1.0625rem] font-semibold leading-7 text-ink">
        {renderUnderlinedText(intro, underlines)}
      </Heading>
      {given ? (
        <fieldset className="mt-4 min-w-0 rounded-2xl border-2 border-[color:light-dark(#b9c9e0,var(--color-mist))] bg-white/85 px-4 py-3">
          <p className="whitespace-pre-line text-[1.0625rem] leading-7 text-ink">{given}</p>
        </fieldset>
      ) : null}
      {groups.map((group, groupIndex) => (
        <fieldset
          key={groupIndex}
          className="mt-4 min-w-0 rounded-2xl border border-[color:light-dark(#d7e3f4,var(--color-mist))] bg-white/85 px-4 pb-3"
        >
          {group.label ? (
            <legend className="px-2 text-[0.95rem] font-semibold text-ink">{group.label}</legend>
          ) : null}
          <div className="space-y-2.5 pt-3">
            {group.lines.map((line, index) => {
              const trimmed = line.trim();
              const match = trimmed.match(/^([ㄱ-ㅎ]\.)\s*(.*)$/);
              const sub = trimmed.startsWith("-") || /^[가-힣]\.\s/.test(trimmed);
              const offset = lineOffsets[groupIndex]?.[index] ?? -1;
              const body =
                offset >= 0
                  ? renderUnderlinedText(trimmed, underlines, offset)
                  : trimmed;
              return match ? (
                <p key={index} className="flex gap-2 break-keep [overflow-wrap:break-word] text-[1.0625rem] leading-7 text-ink">
                  <span className="shrink-0 font-semibold">{match[1]}</span>
                  <span>
                    {offset >= 0
                      ? renderUnderlinedText(
                          match[2],
                          underlines,
                          offset + trimmed.indexOf(match[2]),
                        )
                      : match[2]}
                  </span>
                </p>
              ) : (
                <p
                  key={index}
                  className={`whitespace-pre-line break-keep [overflow-wrap:break-word] text-[1.0625rem] leading-7 text-ink${sub ? " pl-4" : ""}`}
                >
                  {body}
                </p>
              );
            })}
          </div>
        </fieldset>
      ))}
    </>
  );
}
