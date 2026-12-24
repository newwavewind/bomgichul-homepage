import { Fragment } from "react";
import { splitCurrentNotes } from "@/lib/current-note";
import { splitLawCites, type LawCitePart } from "@/lib/law-link";
import { renderWithMath } from "@/components/exam/MathText";

type Part = LawCitePart & { examDay?: boolean };

function toExamDay(parts: LawCitePart[], lawVersions?: Record<string, string>): Part[] {
  if (!lawVersions) return parts;
  return parts.map((part) => {
    const url = part.law && part.article ? lawVersions[`${part.law}|${part.article}`] : undefined;
    return url ? { ...part, href: url, examDay: true } : part;
  });
}

/**
 * 해설 본문. 법령·판례 인용은 국가법령정보센터로 링크한다(앱 CitedText 와 동일).
 *
 * 문항에 시험일 판 주소(lawVersions, 열쇠 「법|조」)가 실려 있으면 그 조문은 **시험 당시 판**으로 연다.
 * 기출 해설은 시험일에 시행 중이던 법으로 썼다 — 지금 조문으로 열면 번호·내용이 달라진 자리가 있다.
 *
 * [개정]·[판례변경] 뒤는 현행 이야기라 줄을 바꿔 따로 보이고, 근거도 현행 조문을 연다. 앞 글은 시험 당시
 * 맞는 설명이고 지금도 그대로인 때가 많아 줄을 긋지 않는다. 앞 글에 「출제 당시」를 달고 줄을 긋는 앱은
 * 공인중개사뿐이라, 그 화면에서만 strikeOld 를 켠다.
 */
export function CitedText({
  text,
  className,
  examDate,
  lawVersions,
  glossaryTerms = [],
  strikeOld = false,
}: {
  text: string;
  className?: string;
  examDate?: string;
  lawVersions?: Record<string, string>;
  glossaryTerms?: readonly string[];
  strikeOld?: boolean;
}) {
  const terms = [...new Set(glossaryTerms.filter(Boolean))].sort((a, b) => b.length - a.length);
  const pattern = terms.length
    ? new RegExp(`(${terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi")
    : null;
  const withGlossary = (value: string) => pattern
    ? value.split(pattern).map((part, index) => index % 2
      ? <span className="exam-glossary-underline" key={index}>{part}</span>
      : <Fragment key={index}>{part}</Fragment>)
    : value;
  // 강조 기호만 걷는다 — 수식($…$)은 아래 renderWithMath 가 그린다(plainStudyText 는 수식을 평문으로 바꾼다)
  const plain = text.replace(/\*+/g, "");
  const { head, notes } = splitCurrentNotes(plain);
  const renderPlain = (value: string, key: string) => <Fragment key={key}>{withGlossary(value)}</Fragment>;
  const renderParts = (value: string, versions?: Record<string, string>) => {
    const cites = splitLawCites(value);
    if (!cites.length) return renderWithMath(value, renderPlain);
    return toExamDay(cites, versions).map((part, i) =>
      part.href ? (
        <a
          key={i}
          href={part.href}
          target="_blank"
          rel="noopener noreferrer"
          className="law-cite"
          title={part.examDay && examDate ? `${examDate} 시험 당시 판으로 열립니다` : undefined}
        >
          {part.text}
        </a>
      ) : (
        <span key={i}>{renderWithMath(part.text, renderPlain)}</span>
      )
    );
  };
  if (!notes.length) {
    const body = renderParts(plain, lawVersions);
    return className ? <span className={className}>{body}</span> : <>{body}</>;
  }
  const old = head.trim();
  return (
    <span className={className}>
      {old && strikeOld ? (
        <span className="text-slate-400 dark:text-slate-500">
          <span className="mr-1.5 inline-block rounded-full bg-slate-100 px-1.5 text-[11px] font-bold leading-[1.7] text-slate-500 no-underline dark:bg-slate-800 dark:text-slate-400">출제 당시</span>
          <span className="line-through decoration-slate-400/70">{renderParts(old, lawVersions)}</span>
        </span>
      ) : old ? renderParts(old, lawVersions) : null}
      {notes.map((note, i) => (
        <span key={i} className="mt-1.5 block">
          <span className="mr-1.5 inline-block rounded-full bg-amber-50 px-1.5 text-[11px] font-bold leading-[1.7] text-amber-700 dark:bg-amber-950 dark:text-amber-300">{note.label}</span>
          {renderParts(note.text)}
        </span>
      ))}
    </span>
  );
}
