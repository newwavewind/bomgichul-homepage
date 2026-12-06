import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { patternBookCatalog, patternBookHref } from "@/lib/pattern-books/catalog";

export const metadata = { title: "과목별 패턴 기본서" };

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
