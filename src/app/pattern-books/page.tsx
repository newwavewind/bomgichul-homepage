import Link from "next/link";
import { patternBookCatalog, patternBookHref, patternBookSubjectCount } from "@/lib/pattern-books/catalog";

export const metadata = { title: "패턴 기본서" };

export default function PatternBooksPage() {
  const sites = [...new Map(patternBookCatalog.map(book => [book.site, book.examTitle]))];
  return (
    <section className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <Link href="/pc-pro" className="text-sm font-semibold text-carbon">‹ PC Pro</Link>
      <h1 className="mt-4 text-3xl font-bold text-ink">패턴 기본서</h1>
      <p className="mt-3 text-sm text-smoke">{sites.length}개 시험 · {patternBookSubjectCount(patternBookCatalog)}과목</p>
      <ul className="mt-7 grid gap-3 sm:grid-cols-2">
        {sites.map(([site, title]) => (
          <li key={site}>
            <Link href={patternBookHref(site)} className="flex items-center justify-between rounded-2xl border border-mist bg-paper p-4 font-semibold text-ink hover:border-ios-blue">
              {title}<span className="text-sm text-smoke">{patternBookSubjectCount(patternBookCatalog.filter(book => book.site === site))}과목 ›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
