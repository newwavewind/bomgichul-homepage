import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  isFreePatternVolume,
  patternBookCatalog,
  patternBookHref,
  patternBookSubjectCount,
} from "@/lib/pattern-books/catalog";
import { buildPageMetadata } from "@/lib/seo";

export const revalidate = 86400;

export function generateStaticParams() {
  return [...new Set(patternBookCatalog.map((book) => book.site))].map((site) => ({ site }));
}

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
    description: `${examTitle} 패턴 기본서 ${patternBookSubjectCount(books)}과목의 목차를 보고 과목마다 무료 1권 본문을 로그인 없이 읽어 볼 수 있습니다.`,
    path: patternBookHref(site),
  });
}

export default async function PatternBookSubjects({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  const books = patternBookCatalog.filter(book => book.site === site);
  if (!books.length) notFound();
  if (books.length === 1) redirect(patternBookHref(site, books[0].id));

  const examTitle = books[0].examTitle;
  const subjectCount = patternBookSubjectCount(books);
  const totalSections = books.reduce((sum, book) => sum + book.sectionCount, 0);
  const freeSections = books.reduce(
    (sum, book) =>
      sum +
      book.sectionIdsByVolume.reduce(
        (volSum, ids, index) => (isFreePatternVolume(index) ? volSum + ids.length : volSum),
        0,
      ),
    0,
  );

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={patternBookHref()} className="text-sm font-semibold text-carbon">‹ 전체 시험 패턴 기본서</Link>
        <Link href={`/${site}`} className="text-sm font-semibold text-electric-blue hover:underline">
          {examTitle} 기출문제 학습 홈 →
        </Link>
      </div>
      <h1 className="mt-4 text-3xl font-bold text-ink">{examTitle} · 패턴 기본서</h1>
      <p className="mt-3 max-w-3xl font-display text-body-sm leading-relaxed text-smoke">
        {examTitle} 실제 기출문제를 단원별 출제 패턴으로 묶어 정리한 자체 기본서입니다.
        총 {subjectCount}개 과목, {totalSections.toLocaleString("ko-KR")}절 가운데 각 과목
        1권({freeSections.toLocaleString("ko-KR")}절)은 로그인 없이 전체 본문을 무료로 읽을 수 있습니다.
      </p>

      <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {books.map(book => {
          const bookFreeCount = book.sectionIdsByVolume.reduce(
            (sum, ids, index) => (isFreePatternVolume(index) ? sum + ids.length : sum),
            0,
          );
          return (
            <li key={book.id}>
              <Link
                href={patternBookHref(site, book.id)}
                prefetch={false}
                className="flex h-full flex-col justify-between rounded-2xl border border-mist bg-paper p-5 transition-colors hover:border-ios-blue"
              >
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-ink">{book.title}</h2>
                  <p className="mt-1.5 font-display text-sm text-smoke">
                    {[book.source, `전체 ${book.sectionCount}절`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className="mt-3 font-display text-[12px] font-medium text-carbon">
                  무료 1권 {bookFreeCount}절 바로 읽기 ›
                </p>
              </Link>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="site-pattern-guide" className="mt-10 rounded-2xl border border-mist bg-snow p-6">
        <h2 id="site-pattern-guide" className="font-display text-[18px] font-semibold text-ink">
          {examTitle} 패턴 기본서 구성 안내
        </h2>
        <p className="mt-2 font-display text-body-sm leading-relaxed text-smoke">
          각 과목 기본서는 실제 기출에서 반복 출제되는 개념을 권·장·절로 나누고, 핵심
          요약과 오답으로 자주 변형되는 지문 포인트를 함께 정리했습니다. 과목을 선택하면
          전체 차례를 먼저 확인하고 무료 1권부터 바로 학습할 수 있으며,{" "}
          <Link href={`/${site}`} className="font-semibold text-carbon underline underline-offset-2">
            {examTitle} 기출문제 허브
          </Link>
          에서 연도별 실제 문항과 선지별 해설을 이어서 풀어 볼 수 있습니다.
        </p>
      </section>
    </section>
  );
}
