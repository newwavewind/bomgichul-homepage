import Link from "next/link";
import {
  isFreePatternVolume,
  patternBookCatalog,
  patternBookHref,
  patternBookSubjectCount,
} from "@/lib/pattern-books/catalog";
import { buildPageMetadata } from "@/lib/seo";

const totalSites = new Set(patternBookCatalog.map(book => book.site)).size;
const totalSubjects = patternBookSubjectCount(patternBookCatalog);

export const metadata = buildPageMetadata({
  title: "패턴 기본서",
  description: `봄기출 패턴 기본서 ${totalSites}개 시험 ${totalSubjects}과목의 단원 목차와 무료 1권 본문을 로그인 없이 읽어 볼 수 있습니다.`,
  path: patternBookHref(),
});

function countFreeSections(entries: readonly (typeof patternBookCatalog)[number][]) {
  return entries.reduce(
    (sum, book) =>
      sum +
      book.sectionIdsByVolume.reduce(
        (volSum, ids, index) => (isFreePatternVolume(index) ? volSum + ids.length : volSum),
        0,
      ),
    0,
  );
}

export default function PatternBooksPage() {
  const sites = [...new Map(patternBookCatalog.map(book => [book.site, book.examTitle]))];
  const totalSections = patternBookCatalog.reduce((sum, book) => sum + book.sectionCount, 0);
  const totalFreeSections = countFreeSections(patternBookCatalog);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <Link href="/" className="text-sm font-semibold text-carbon">‹ 전체 시험</Link>
      <header className="mt-4">
        <h1 className="text-3xl font-bold text-ink">봄기출 패턴 기본서</h1>
        <p className="mt-3 max-w-3xl font-display text-body-sm leading-relaxed text-smoke">
          기출문제를 단원·쟁점별로 분석해 출제 빈도가 높은 핵심 개념과 선지 패턴을
          한 권의 흐름으로 정리한 봄기출 자체 기본서입니다. {sites.length}개 시험{" "}
          {totalSubjects}과목의 전체 목차와 각 과목 무료 1권({totalFreeSections.toLocaleString("ko-KR")}절)은
          로그인 없이 웹에서 바로 읽을 수 있습니다.
        </p>
      </header>

      <dl className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: "수록 시험·과목", value: `${sites.length}개 시험 · ${totalSubjects}과목` },
          { label: "전체 단원(절)", value: `${totalSections.toLocaleString("ko-KR")}절` },
          { label: "무료 공개 범위", value: `각 과목 1권 · ${totalFreeSections.toLocaleString("ko-KR")}절` },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-mist bg-paper px-4 py-3.5">
            <dt className="font-display text-[12px] text-smoke">{item.label}</dt>
            <dd className="mt-1 font-display text-[15px] font-semibold text-ink sm:text-[17px]">{item.value}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {sites.map(([site, title]) => {
          const siteBooks = patternBookCatalog.filter(book => book.site === site);
          const siteSubjects = patternBookSubjectCount(siteBooks);
          const siteSections = siteBooks.reduce((sum, book) => sum + book.sectionCount, 0);
          const siteFreeSections = countFreeSections(siteBooks);
          const previewTitles = [...new Set(siteBooks.map(book => book.title))].slice(0, 4).join(" · ");
          const targetHref = siteBooks.length === 1 ? patternBookHref(site, siteBooks[0].id) : patternBookHref(site);
          return (
            <li key={site}>
              <Link
                href={targetHref}
                className="flex h-full flex-col justify-between rounded-2xl border border-mist bg-paper p-5 transition-colors hover:border-ios-blue"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-[18px] font-semibold text-ink">{title}</h2>
                    <span className="shrink-0 text-sm font-medium text-carbon">{siteSubjects}과목 ›</span>
                  </div>
                  <p className="mt-2 line-clamp-2 font-display text-[13px] leading-relaxed text-smoke">
                    {previewTitles}{siteSubjects > 4 ? ` 외 ${siteSubjects - 4}과목` : ""}
                  </p>
                </div>
                <p className="mt-3 font-display text-[12px] text-fog">
                  전체 {siteSections.toLocaleString("ko-KR")}절 · 무료 1권 {siteFreeSections.toLocaleString("ko-KR")}절 공개
                </p>
              </Link>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="pattern-book-guide" className="mt-12 rounded-2xl border border-mist bg-snow p-6">
        <h2 id="pattern-book-guide" className="font-display text-[19px] font-semibold text-ink">
          패턴 기본서 활용 방법
        </h2>
        <div className="mt-3 grid gap-4 font-display text-body-sm leading-relaxed text-smoke md:grid-cols-3">
          <div>
            <p className="font-semibold text-ink">1. 단원 목차로 출제 비중 파악</p>
            <p className="mt-1">과목 첫 화면에서 전체 권·장·절 목차와 수록 연도를 확인해 자주 다루는 영역부터 우선순위를 정할 수 있습니다.</p>
          </div>
          <div>
            <p className="font-semibold text-ink">2. 무료 1권 본문으로 패턴 학습</p>
            <p className="mt-1">각 과목 1권의 절마다 핵심 개념 요약, 기출에서 자주 바뀌는 표현, 관련 법령·판례 근거를 로그인 없이 읽을 수 있습니다.</p>
          </div>
          <div>
            <p className="font-semibold text-ink">3. 기출문제와 함께 복습</p>
            <p className="mt-1">기본서에서 익힌 개념을 각 시험 허브의 연도별 기출문제와 선지별 해설로 바로 확인하며 실전 감각을 다져 보세요.</p>
          </div>
        </div>
      </section>
    </section>
  );
}
