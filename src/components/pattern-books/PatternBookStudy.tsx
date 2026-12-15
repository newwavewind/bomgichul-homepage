import type {
  PatternEdition, PatternExamReference, PatternFigure, PatternRule, PatternSource, PatternTerm, PatternVisual,
} from "@/lib/pattern-books/types";
import { GlossaryHanjaButton } from "@/components/pc-pro/glossary/GlossaryDetails";
import { patternRuleStars } from "@/lib/pattern-books/reading";
import { PatternImageZoom, PatternKeyword } from "./PatternBookControls";
import { PatternQuestionList, PatternRoundLine, PatternSaryoCards } from "./PatternHistory";
import styles from "./pattern-book.module.css";

export function PatternVisuals({ visual, visuals }: { visual?: PatternVisual; visuals?: PatternVisual[] }) {
  return <>{[...(visual ? [visual] : []), ...(visuals ?? [])].map((item, index) => (
    <figure className={styles.visual} key={index}>
      {item.title && <figcaption>{item.title}</figcaption>}
      {item.type === "table" ? (
        <div className={styles.tableScroll}>
          <table aria-label={item.title}>
            <thead><tr>{item.headers.map((header, i) => <th scope="col" key={i}>{header}</th>)}</tr></thead>
            <tbody>{item.rows.map((row, i) => (
              <tr key={i}>{row.map((value, j) => j === 0
                ? <th scope="row" key={j}>{value}</th>
                : <td key={j}>{value}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <ol className={styles.flow}>
        {item.steps.map(({ label, text }, i) => <li key={i}><strong>{label}</strong><p>{text}</p></li>)}
      </ol>}
    </figure>
  ))}</>;
}

export function PatternSources({ sources }: { sources?: PatternSource[] }) {
  if (!sources?.length) return null;
  return <div className={styles.sources}>
    <strong>근거</strong>
    {sources.map(({ label, href, body, summary, facts, point }, i) => body || summary || point ? (
      <details className={styles.chipDisclosure} key={i}>
        <summary>{label}</summary>
        {/* 한국사 근거 상자(앱 12-14): 시험 범위 요약(없으면 표제어 뜻) · 자주 나오는 사실 · 이 패턴과 이어지는 대목 */}
        <div className={styles.disclosureBody}>
          {(summary || body) && <p>{summary || body}</p>}
          {facts?.length ? <ul className={styles.sourceFacts}>{facts.map((fact, j) => <li key={j}>{fact}</li>)}</ul> : null}
          {point && <div className={styles.sourcePoint}>
            <p className={styles.sourcePointLabel}>이 패턴과 이어지는 대목</p>
            <p>{point}</p>
          </div>}
          {href && <SourceLink href={href}>원문에서 보기</SourceLink>}
        </div>
      </details>
    ) : href ? <SourceLink key={i} href={href} chip>{label}</SourceLink> : null)}
  </div>;
}

function SourceLink({ href, children, chip = false }: { href: string; children: string; chip?: boolean }) {
  const external = /^https?:\/\//.test(href);
  return <a href={href} className={chip ? styles.sourceChip : styles.sourceLink}
    target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
    {children}{external && <> <span aria-hidden="true">↗</span><span className="sr-only"> (새 창에서 열림)</span></>}
  </a>;
}

function ExamImages({ images, label }: { images: NonNullable<PatternExamReference["images"]>; label: string }) {
  return <div className={styles.examImages}>
    {images.map(({ src, alt }, i) => <figure className={styles.examImage} key={`${src}-${i}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Preserve the direct entitlement-checked asset URL. */}
      <img src={src} alt={alt || `${label} 자료`} loading="lazy" />
      <figcaption><span>자료</span><PatternImageZoom src={src} alt={alt || `${label} 자료`} /></figcaption>
    </figure>)}
  </div>;
}

function StudyFigures({ figures }: { figures: PatternFigure[] }) {
  return <div className={styles.examImages}>
    {figures.map(({ src, alt, caption, credit, href, width, height }, index) => (
      <figure className={styles.examImage} key={`${src}-${index}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Curricular figures use the entitlement-checked original. */}
        <img src={src} alt={alt || caption || ""} width={width} height={height} loading="lazy" />
        <figcaption>
          <span>
            {caption && <span>{caption}</span>}
            {credit && (href ? <SourceLink href={href}>{credit}</SourceLink> : <small>{credit}</small>)}
            {!credit && href && <SourceLink href={href}>원문에서 보기</SourceLink>}
          </span>
          <PatternImageZoom src={src} alt={alt || caption || ""} />
        </figcaption>
      </figure>
    ))}
  </div>;
}

function ExamMaterial({ reference }: { reference: PatternExamReference }) {
  return <>
    {reference.material && <p className={styles.materialText}>{reference.material}</p>}
    {reference.images?.length ? <ExamImages images={reference.images} label={reference.label} /> : null}
  </>;
}

const choiceMarkers = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];

function ExamQuestion({ reference }: { reference: PatternExamReference }) {
  const question = reference.label.match(/(?:^|\s)(\d+)\s*번(?:\s|$)/u)?.[1];
  return <div className={styles.examQuestion}>
    {reference.stem && <p className={styles.examStem}>{question && !/^\s*\d+[.)]/u.test(reference.stem) && `${question}. `}{reference.stem}</p>}
    <ExamMaterial reference={reference} />
    {reference.choices?.length ? <ol className={styles.examChoices} aria-label="선택지">
      {reference.choices.map((choice, index) => (
        <li key={index}>
          {/^\s*[①②③④⑤⑥⑦⑧⑨⑩]/u.test(choice) ? choice : (
            <><span>{choiceMarkers[index] ?? `${index + 1}.`}</span>{choice}</>
          )}
        </li>
      ))}
    </ol> : null}
    {(reference.answer || reference.explanation) && <details className={styles.examAnswer}>
      <summary>정답과 해설 보기</summary>
      {reference.answer && <p><strong>정답 {choiceMarkers[Number(reference.answer) - 1] ?? reference.answer}</strong></p>}
      {reference.explanation && <p>{reference.explanation}</p>}
    </details>}
    {reference.href && <SourceLink href={reference.href} chip>기출 원문 열기</SourceLink>}
  </div>;
}

export function PatternReferences({ references }: { references?: PatternExamReference[] }) {
  if (!references?.length) return null;
  return <details className={styles.references}>
    <summary><span>기출 보기 <b>{references.length}</b></span></summary>
    <ul>
      {references.map(reference => {
        const hasContent = Boolean(reference.stem || reference.material || reference.images?.length
          || reference.choices?.length || reference.answer || reference.explanation);
        return <li key={reference.id}>
          {hasContent || (reference.href && !reference.proOnly) ? <details className={styles.questionDisclosure}>
            <summary><strong>{reference.label}</strong>{reference.related && <small>함께 볼 기출</small>}</summary>
            <ExamQuestion reference={reference} />
          </details> : <div className={styles.questionPlaceholder}>
            <strong>{reference.label}</strong>{reference.related && <small>함께 볼 기출</small>}
            {reference.proOnly && <small>잠김</small>}
            {reference.href && <SourceLink href={reference.href}>기출에서 보기</SourceLink>}
          </div>}
        </li>;
      })}
    </ul>
  </details>;
}

function PatternTerms({ terms }: { terms?: PatternTerm[] }) {
  if (!terms?.length) return null;
  const hanjaTerms = terms.flatMap(({ label, hanja }) => hanja ? [{ term: label, hanja }] : []);
  return <div className={styles.terms}>
    {terms.map(({ label, kicker, hanja, description, tip, sources }) => (
      <details key={label} className={styles.chipDisclosure}>
        <summary>{kicker ?? "용어"} · {label}</summary>
        <div className={styles.disclosureBody}>
          <div className={styles.termHeading}>
            <h4>{label}</h4>
            {hanja && <GlossaryHanjaButton entry={{ term: label, hanja }} siblings={hanjaTerms} />}
          </div>
          {description && <p>{description}</p>}
          {tip && <p>{tip}</p>}
          <PatternSources sources={sources} />
        </div>
      </details>
    ))}
  </div>;
}

function PatternStatement({ text, highlight }: { text: string; highlight?: string }) {
  const start = highlight ? text.indexOf(highlight) : -1;
  return <p className={styles.statement}>
    {start >= 0 && highlight ? (
      <>{text.slice(0, start)}<PatternKeyword>{highlight}</PatternKeyword>{text.slice(start + highlight.length)}</>
    ) : text}
  </p>;
}

export function PatternStudyRule({ rule, edition, background, backgroundSources, anchorPrefix = "pattern", history = false }: {
  rule: PatternRule; edition: PatternEdition; background?: string[]; backgroundSources?: PatternSource[]; anchorPrefix?: string;
  /** 한국사 책 — 앱 사료 한국사 1.3.20 처럼 회차 눌러 풀기·관련 사료·기출 보기 안에서 풀기 */
  history?: boolean;
}) {
  const references = rule.references ?? [];
  const occurrences = new Map(references.filter(reference => !reference.related).map(reference => [reference.id.split("#")[0], reference]));
  const count = rule.occurrenceCount ?? occurrences.size;
  const stars = patternRuleStars(rule);
  const primary = references.find(reference => reference.id === rule.primaryReferenceId);
  const hasMaterial = Boolean(primary?.material || primary?.images?.length);
  const full = edition === "basic";
  const brief = edition === "week";
  const figures = rule.figures ?? [];

  return <article className={styles.rule} id={`${anchorPrefix}-${rule.id}`}>
    {/* 별은 앱처럼 제목 바로 옆(12-10 사용자) */}
    <h3 className={styles.ruleTitle}><span className={styles.ruleNumber}>패턴 {rule.number}</span>
      <span className={styles.ruleTitleText}>{rule.title}</span>
      {stars > 0 && <span className={styles.ruleStars} role="img" aria-label={`중요도 별 ${stars}개`}>
        {"★".repeat(stars)}<span aria-hidden="true">{"★".repeat(3 - stars)}</span>
      </span>}
    </h3>
    <PatternStatement text={rule.statement} highlight={rule.highlight} />
    {!brief && count > 0 && (history ? <PatternRoundLine count={count} references={references.filter(reference => !reference.related)} />
      : <p className={styles.occurrence}>
        출제 <b>{count}문항</b>{occurrences.size > 0 && ` · ${[...new Set(
          [...occurrences.values()].map(reference => reference.label.replace(/\s+\d+\s*번.*$/u, "")),
        )].join(" · ")}`}
      </p>)}
    {!brief && rule.trap && <div className={styles.trap}><h4>함정</h4><p>{rule.trap}</p></div>}
    {full && (background?.length || rule.concept.length || rule.visual || rule.visuals?.length || hasMaterial || figures.length) ? (
      <div className={styles.concept}>
        <h4>핵심 개념</h4>
        {background?.length ? <div className={styles.conceptBackground}>
          {background.map((paragraph, index) => <p className={styles.conceptCopy} key={index}>{paragraph}</p>)}
          <PatternSources sources={backgroundSources} />
        </div> : null}
        {primary && rule.concept.length > 0 && <p className={styles.conceptLabel}>
          기출로 이해하기{!hasMaterial && <small>{primary.label}</small>}
        </p>}
        {rule.concept.map((paragraph, index) => <p className={styles.conceptCopy} key={index}>{paragraph}</p>)}
        <PatternVisuals visual={rule.visual} visuals={rule.visuals} />
        {figures.length > 0 && <StudyFigures figures={figures} />}
        {primary && hasMaterial && <div className={styles.workedMaterial}>
          <h5 className={styles.conceptLabel}>기출 자료 <small>{primary.label}</small></h5>
          <ExamMaterial reference={primary} />
        </div>}
      </div>
    ) : null}
    {edition === "month" && figures.length > 0 && <details className={styles.references}>
      <summary>그림 자료</summary>
      <StudyFigures figures={figures} />
    </details>}
    {!brief && history && <PatternSaryoCards saryo={rule.saryo} />}
    {!brief && <>
      <PatternSources sources={full && backgroundSources?.length ? rule.sources?.filter(source => !backgroundSources.some(
        backgroundSource => backgroundSource.href === source.href && backgroundSource.label === source.label,
      )) : rule.sources} />
      {history ? <PatternQuestionList references={references} /> : <PatternReferences references={references} />}
      <PatternTerms terms={rule.terms} />
    </>}
  </article>;
}
