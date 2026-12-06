import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PatternBookCover, PatternBookReader } from "@/components/pattern-books/PatternBook";
import { canLinkPcSubject } from "@/lib/pc-access/catalog";
import { pcStudyPlanPath } from "@/lib/pc-access/study-context";
import { findPatternBook, patternBookCatalog, patternBookHref } from "@/lib/pattern-books/catalog";
import { patternBookAccess } from "@/lib/pattern-books/access";
import { patternBookContents, patternEdition, patternSectionForViewer, readPatternBook } from "@/lib/pattern-books/content";
import { patternReadingSpread } from "@/lib/pattern-books/reading";
import type { PatternEdition } from "@/lib/pattern-books/types";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ site: string; book: string; section?: string[] }>;
  searchParams: Promise<{ edition?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { site, book } = await params;
  const entry = findPatternBook(site, book);
  return { title: entry ? `${entry.title} · 패턴 기본서` : "패턴 기본서", robots: { index: false, follow: true } };
}

export default async function PatternBookPage({ params, searchParams }: Props) {
  const [{ site, book: id, section }, { edition: requestedEdition }] = await Promise.all([params, searchParams]);
  if (section && section.length !== 1) notFound();
  const book = await readPatternBook(site, id);
  if (!book) notFound();

  const access = await patternBookAccess(book.offerIds);
  const entitled = access === "granted";
  const contents = patternBookContents(book, entitled);
  const edition = patternEdition(requestedEdition);
  const selectedId = section?.[0];
  const withEdition = (path: string, target: PatternEdition) => target === "basic" ? path : `${path}?edition=${target}`;
  const editionHref = (target: PatternEdition) => withEdition(patternBookHref(site, id, selectedId), target);
  const sectionHref = (sectionId: string) => withEdition(patternBookHref(site, id, sectionId), edition);
  const coverHref = withEdition(patternBookHref(site, id), edition);

  if (!selectedId) return <PatternBookCover book={contents} edition={edition} sectionHref={sectionHref} editionHref={editionHref}
    subjectsHref={patternBookCatalog.filter(entry => entry.site === site).length > 1 ? patternBookHref(site) : undefined} />;

  const selected = patternSectionForViewer(book, selectedId, entitled);
  if (!selected) notFound();
  if (selected.section) {
    const spread = patternReadingSpread(contents, edition, selectedId);
    if (!spread) notFound();
    const facingSection = spread.facing && !spread.facing.summary.locked
      ? patternSectionForViewer(book, spread.facing.summary.id, entitled)?.section
      : undefined;
    return <PatternBookReader book={contents} section={selected.section} facingSection={facingSection} spread={spread} edition={edition}
      sectionHref={sectionHref} editionHref={editionHref} coverHref={coverHref} homeHref={site === "history" ? undefined : coverHref} />;
  }

  const offer = book.offerIds.find(canLinkPcSubject);
  const planHref = offer ? pcStudyPlanPath(offer) : "/pc-pro";
  return (
    <section className="mx-auto max-w-3xl px-4 py-10 md:px-6">
      <Link href={coverHref} className="text-sm font-semibold text-carbon">‹ 차례</Link>
      <div className="mt-4 rounded-2xl border border-mist bg-paper p-6 sm:p-8">
        <p className="text-sm font-semibold text-carbon">PC Pro</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">{selected.title}</h1>
        <p className="mt-3 leading-relaxed text-smoke">{access === "unavailable"
          ? "지금은 구매 내역을 확인하기 어렵습니다. 잠시 후 다시 열어 주세요."
          : "이 절은 PC Pro에서 열 수 있습니다. 앱에서 구매한 과목을 홈페이지 계정에 연결해 주세요."}</p>
        {access !== "unavailable" && (
          <Link href={access === "login" ? `/login?next=${encodeURIComponent(sectionHref(selectedId))}` : planHref}
            className="mt-5 inline-flex rounded-xl bg-carbon px-4 py-2.5 font-semibold text-paper">
            {access === "login" ? "로그인" : "앱 구매 연결"}
          </Link>
        )}
      </div>
    </section>
  );
}
