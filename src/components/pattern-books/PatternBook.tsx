import Link from "next/link";
import { isPatternBookSupplement, isPatternSectionInEdition, type PatternReadingSpread } from "@/lib/pattern-books/reading";
import type { PatternBookContents, PatternEdition, PatternSection, PatternSectionSummary } from "@/lib/pattern-books/types";
import { PatternBookControls, PatternBookPreface, PatternBookResume } from "./PatternBookControls";
import { PatternReferences, PatternSources, PatternStudyRule, PatternVisuals } from "./PatternBookStudy";
import { PatternBookReadingSurface } from "./PatternBookTurn";
import { PatternEraBand, PatternEraLine } from "./PatternEra";
import styles from "./pattern-book.module.css";

type BookNavigation = {
  book: PatternBookContents;
  edition: PatternEdition;
  sectionHref: (id: string) => string;
  editionHref: (edition: PatternEdition) => string;
};

const editions = [
  { id: "basic", title: "기본서", description: "설명 · 비교표 · 기출 풀이" },
  { id: "month", title: "1달 전", description: "모든 패턴 + 함정" },
  { id: "week", title: "1주 전", description: "★★ 이상 · 한 줄씩" },
] as const;

function EditionSwitch({ edition, editionHref, compact = false }: Pick<BookNavigation, "edition" | "editionHref">
  & { compact?: boolean }) {
  return <nav className={styles.editions} aria-label="기본서 두께">
    {editions.map(({ id, title, description }) => <Link href={editionHref(id)} prefetch={false} key={id} aria-current={edition === id ? "page" : undefined}>
      <strong>{title}</strong>{!compact && <small>{description}</small>}
    </Link>)}
  </nav>;
}

function LockIcon() {
  return <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <rect x="3.5" y="7.5" width="9" height="6" rx="1" /><path d="M5.5 7.5v-2a2.5 2.5 0 1 1 5 0v2" />
  </svg>;
}

function TocRow({ section, edition, href, current, keepEmpty }: {
  section: PatternSectionSummary; edition: PatternEdition; href: string; current?: boolean; keepEmpty: boolean;
}) {
  const count = edition === "week" ? section.frequentCount : section.patternCount;
  if (!isPatternSectionInEdition(section, edition, keepEmpty)) return <span aria-disabled="true" className={styles.tocRow}>
    <span className={styles.tocRowTitle}>{section.title}</span>
    <span className={styles.tocRowCount}>{isPatternBookSupplement(section.id) ? "기본서 두께에서" : "패턴 0"}</span>
  </span>;
  return <Link className={styles.tocRow} href={href} prefetch={false} aria-current={current ? "page" : undefined}>
    <span className={styles.tocRowTitle}>{section.title}</span>
    <span className={styles.tocRowCount}>
      {section.locked && <><LockIcon /><span className="sr-only">잠김</span></>}
      {!isPatternBookSupplement(section.id) && `패턴 ${count.toLocaleString("ko-KR")}`}
    </span>
  </Link>;
}

function TableOfContents({ book, edition, sectionHref, active }: Pick<BookNavigation, "book" | "edition" | "sectionHref">
  & { active?: string }) {
  return <nav className={active ? styles.sidebar : styles.toc} aria-label="기본서 차례">
    <h2 className={styles.tocTitle}>차 례</h2>
    {book.volumes.map((volume, index) => {
      const count = edition === "week" ? volume.frequentCount : volume.patternCount;
      const title = <>
        <span className={styles.volumeNumber}>제{index + 1}편</span>
        <strong>{volume.title}</strong>
        <span className={styles.volumeCount}>{count.toLocaleString("ko-KR")}패턴</span>
      </>;
      const sections = <ol className={styles.tocList}>
        {volume.sections.map(section => <li key={section.id}>
          <TocRow section={section} edition={edition} href={sectionHref(section.id)} current={section.id === active}
            keepEmpty={book.site === "history"} />
        </li>)}
      </ol>;
      return active ? <details key={volume.id} className={styles.volume} open={volume.sections.some(s => s.id === active)}>
        <summary className={styles.volumeTitle}>{title}</summary>{sections}
      </details> : <section key={volume.id} className={styles.volume}>
        <h3 className={styles.volumeTitle}>{title}</h3>{sections}
      </section>;
    })}
  </nav>;
}

function Preface({ preface }: { preface: NonNullable<PatternBookContents["preface"]> }) {
  return <PatternBookPreface>
    <p className={styles.kicker}>머리말</p>
    <h2>{preface.title}</h2>
    {preface.intro.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    {preface.sections.map(({ title, paragraphs }, index) => <section key={index}>
      <h3>{title}</h3>
      {paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
    </section>)}
  </PatternBookPreface>;
}

function bookTitle(title: string) {
  return title.endsWith("패턴 기본서") ? title : `${title} · 패턴 기본서`;
}

export function PatternBookCover({ book, edition, sectionHref, editionHref, subjectsHref }: BookNavigation & {
  subjectsHref?: string;
}) {
  const available = (section: PatternSectionSummary) => !section.locked && isPatternSectionInEdition(section, edition, book.site === "history");
  const first = book.volumes.find(volume => volume.sections.some(available));
  const start = first?.sections.find(available);
  return <div className={`${styles.book} ${styles.coverLayout}`} data-book={book.site}>
    <div className={styles.coverGroup} data-subject-selector={subjectsHref ? "true" : undefined}>
      <section className={styles.cover} aria-labelledby="pattern-book-cover-title">
        <p className={styles.kicker}>봄기출 · 기출 판단 패턴집</p>
        {subjectsHref && <Link className={styles.subjectSwitch} href={subjectsHref} prefetch={false}>과목 변경 <span aria-hidden="true">›</span></Link>}
        <h1 id="pattern-book-cover-title">{bookTitle(book.title)}</h1>
        <p className={styles.coverMeta}>
          {/* 한국사 책은 앱 표지처럼 「한능검 심화 제65회~제81회 · 패턴 · ★★★」 */}
          <span>{book.site === "history" && book.subtitle ? `${book.subtitle} ${book.source ?? ""}`.trim() : book.subtitle ?? book.examTitle}</span>
          <span>패턴 <b>{book.patternCount.toLocaleString("ko-KR")}</b>개</span>
          <span><span className={styles.coverStars} role="img" aria-label="별 세 개">★★★</span> <b>{book.threeStarCount.toLocaleString("ko-KR")}</b>개</span>
          {book.site !== "history" && book.examCount > 0 && <span>기출 <b>{book.examCount.toLocaleString("ko-KR")}</b>문항</span>}
          {book.site !== "history" && <span>절 <b>{book.sectionCount.toLocaleString("ko-KR")}</b>개</span>}
        </p>
        {first && start && <PatternBookResume bookKey={`${book.site}/${book.id}`} fallback={{
          href: sectionHref(start.id), title: `${first.title} › ${start.title}`,
        }} />}
      </section>
      {book.preface && <Preface preface={book.preface} />}
    </div>
    <EditionSwitch edition={edition} editionHref={editionHref} />
    <TableOfContents book={book} edition={edition} sectionHref={sectionHref} />
  </div>;
}

function ReaderPage({ book, section, edition, partNumber, partTitle, sectionNumber, pageNumber, pageCount, facing = false }: {
  book: PatternBookContents; section: PatternSection; edition: PatternEdition;
  partNumber: number; partTitle: string; sectionNumber: number; pageNumber: number; pageCount: number; facing?: boolean;
}) {
  const supplement = isPatternBookSupplement(section.id);
  const view = supplement ? "basic" : edition;
  const rules = view === "week" ? section.rules.filter(rule => (rule.occurrenceCount
    ?? new Set(rule.references?.filter(reference => !reference.related).map(reference => reference.id.split("#")[0])).size) >= 2) : section.rules;
  const directReferences = section.references ?? [];
  const references = new Map(
    [...directReferences, ...section.rules.flatMap(rule => rule.references ?? [])]
      .filter(reference => !reference.related).map(reference => [reference.id.split("#")[0], reference]),
  );
  const sessions = new Set([...references.values()].flatMap(reference => reference.label.match(/제\d+회|\d{4}년/u)?.[0] ?? []));
  const backgroundInConcept = book.site === "history" && rules.length > 0;
  const headingId = facing ? "pattern-facing-section-title" : "pattern-section-title";
  return <article className={styles.paper} aria-labelledby={headingId}>
    <p className={styles.running}>
      <span>제{partNumber}편 {partTitle}</span><span>{bookTitle(book.title)}</span>
    </p>
    <header>
      <p className={styles.sectionMeta}><span>{supplement ? "정리" : `제${sectionNumber}절`}</span><span>{pageNumber} / {pageCount}</span></p>
      <h2 className={styles.sectionTitle} id={headingId}>{section.title}</h2>
      {book.site === "history" && <>
        <PatternEraLine section={{ id: `${headingId}-${section.id}`, era: section.era, eraSplit: section.eraSplit, eraParallel: section.eraParallel }} />
        <PatternEraBand partIndex={partNumber - 1} sectionIndex={sectionNumber - 1}
          sectionCount={book.volumes[partNumber - 1]?.sections.length ?? 1} dated={Boolean(section.era?.text || section.eraSplit?.length)} />
      </>}
      {view !== "week" && section.intro.map((paragraph, index) => <p className={styles.intro} key={index}>{paragraph}</p>)}
      {view !== "week" && section.examFocus.length > 0 && <div className={styles.focus}>
        <h3>출제 포인트</h3>
        {section.examFocus.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        {references.size > 0 && <small>이 절 근거 기출 {references.size}문항{
          sessions.size > 0 && ` · ${sessions.size}${book.site === "history" ? "개 회차" : "개년"}`
        }</small>}
      </div>}
      {view === "basic" && <>
        <PatternVisuals visual={section.visual} visuals={section.visuals} />
        {!backgroundInConcept && section.background?.length ? (
          <div className={styles.background}>
            {section.background.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            <PatternSources sources={section.backgroundSources} />
          </div>
        ) : null}
      </>}
      {view !== "week" && <PatternReferences references={directReferences} />}
    </header>
    {rules.length ? (
      <div className={styles.rules}>{rules.map((rule, index) => {
        const showBackground = backgroundInConcept && index === 0;
        return <PatternStudyRule key={rule.id} rule={rule} edition={view} history={book.site === "history"}
          anchorPrefix={facing ? "pattern-facing" : undefined}
          background={showBackground ? section.background : undefined}
          backgroundSources={showBackground && section.background?.length ? section.backgroundSources : undefined} />;
      })}</div>
    ) : view === "week" ? <p className={styles.intro}>이 절에는 두 번 이상 출제된 패턴이 없습니다.</p> : null}
    <p className={styles.folio} aria-label={`${pageNumber}쪽`}>{pageNumber}</p>
  </article>;
}

export function PatternBookReader({ book, section, facingSection, spread, edition, sectionHref, editionHref, coverHref, homeHref }: BookNavigation & {
  section: PatternSection; facingSection?: PatternSection; spread: PatternReadingSpread; coverHref: string; homeHref?: string;
}) {
  const { current, facing, previous, previousSpread, nextSpread, pageNumber, pageCount } = spread;

  return <div className={`${styles.book} ${styles.readerBook}`} data-book={book.site}>
    <PatternBookControls title="패턴 기본서" bookKey={`${book.site}/${book.id}`}
      href={sectionHref(section.id)} sectionTitle={`${current.partTitle} › ${section.title}`} homeHref={homeHref}>
      <div className={styles.readingBar}>
        <Link className={styles.contentsLink} href={coverHref} prefetch={false}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          목차
        </Link>
        <EditionSwitch compact edition={edition} editionHref={editionHref} />
      </div>
      <div className={styles.readingLayout}>
        <TableOfContents book={book} edition={edition} sectionHref={sectionHref} active={section.id} />
        <div className={styles.readingMain}>
          <PatternBookReadingSurface
            previous={previous ? { title: previous.summary.title, href: sectionHref(previous.summary.id) } : undefined}
            next={facing ? { title: facing.summary.title, href: sectionHref(facing.summary.id) } : undefined}
            previousSpread={previousSpread ? { title: previousSpread.summary.title, href: sectionHref(previousSpread.summary.id) } : undefined}
            nextSpread={nextSpread ? { title: nextSpread.summary.title, href: sectionHref(nextSpread.summary.id) } : undefined}
          >
            <ReaderPage key={`${section.id}/${edition}`} book={book} section={section} edition={edition} partNumber={current.partNumber}
              partTitle={current.partTitle} sectionNumber={current.sectionNumber} pageNumber={pageNumber} pageCount={pageCount} />
            {facing && (facingSection || facing.summary.locked) && <div className={styles.facingPage}>
              {facingSection ? <ReaderPage key={`${facingSection.id}/${edition}`} book={book} section={facingSection} edition={edition}
                partNumber={facing.partNumber} partTitle={facing.partTitle} sectionNumber={facing.sectionNumber}
                pageNumber={pageNumber + 1} pageCount={pageCount} facing />
                : <article className={`${styles.paper} ${styles.lockedPaper}`} aria-labelledby="pattern-facing-section-title">
                  <p className={styles.running}>
                    <span>제{facing.partNumber}편 {facing.partTitle}</span><span>{bookTitle(book.title)}</span>
                  </p>
                  <p className={styles.sectionMeta}><span>{isPatternBookSupplement(facing.summary.id) ? "정리" : `제${facing.sectionNumber}절`}</span><span>{pageNumber + 1} / {pageCount}</span></p>
                  <h2 className={styles.sectionTitle} id="pattern-facing-section-title">{facing.summary.title}</h2>
                  <Link href={sectionHref(facing.summary.id)} prefetch={false}><LockIcon /> PC Pro로 열기</Link>
                  <p className={styles.folio} aria-label={`${pageNumber + 1}쪽`}>{pageNumber + 1}</p>
                </article>}
            </div>}
          </PatternBookReadingSurface>
        </div>
      </div>
    </PatternBookControls>
  </div>;
}
