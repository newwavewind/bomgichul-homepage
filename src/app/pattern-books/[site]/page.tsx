import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { patternBookCatalog, patternBookHref, patternBookSubjectCount } from "@/lib/pattern-books/catalog";
import { buildPageMetadata } from "@/lib/seo";

/**
 * 시험마다 제목·canonical 을 따로 단다. 예전에는 모든 시험이 「과목별 패턴 기본서」 한 제목에
 * canonical 이 없어 /pattern-books/police 와 /pattern-books/firefighter 가 검색에서 구별되지 않았다(12-10 검수).
 */
export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  const { site } = await params;
  const books = patternBookCatalog.filter(book => book.site === site);
  if (!books.length) return { title: "과목별 패턴 기본서" };
  const examTitle = books[0].examTitle;
  return buildPageMetadata({
    title: `${examTitle} 과목별 패턴 기본서`,
    description: `${examTitle} 패턴 기본서 ${patternBookSubjectCount(books)}과목의 목차를 보고 과목마다 무료 범위를 읽어 볼 수 있습니다.`,
    path: patternBookHref(site),
  });
}

export default async function PatternBookSubjects({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const books = patternBookCatalog.filter(book => book.site === site);
  if (!books.length) notFound();
  if (books.length === 1) redirect(patternBookHref(site, books[0].id));

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <Link href={patternBookHref()} className="text-sm font-semibold text-carbon">‹ 전체 시험</Link>
      <h1 className="mt-4 text-3xl font-bold text-ink">{books[0].examTitle} · 패턴 기본서</h1>
      <p className="mt-3 text-sm text-smoke">과목을 선택해 무료 범위를 읽어 볼 수 있습니다.</p>
      <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {books.map(book => (
          <li key={book.id}>
            <Link href={patternBookHref(site, book.id)} prefetch={false}
              className="block rounded-2xl border border-mist bg-paper p-4 hover:border-ios-blue">
              <span className="font-semibold text-ink">{book.title}</span>
              <span className="mt-1 block text-sm text-smoke">{[book.source, `${book.sectionCount}절`].filter(Boolean).join(" · ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
