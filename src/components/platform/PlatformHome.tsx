import Link from "next/link";
import { ChristmasScene } from "@/components/holiday/Christmas";
import {
  NewYearHeroBackdrop,
  NewYearHeroBadge,
  NewYearOverviewAccent,
} from "@/components/holiday/NewYear";
import { GuestContinueStudying } from "@/components/platform/GuestContinueStudying";
import { PastExamPdfSearch } from "@/components/platform/PastExamPdfSearch";
import { PersonalHomeGate } from "@/components/platform/PersonalHomeGate";
import {
  HomeExamSelection,
  type HomeExamCard,
} from "@/components/platform/HomeExamSelection";
import { AdRail } from "@/components/ads/AdRail";
import { isPublicExamPathVisible } from "@/lib/public-exam-visibility";
import { hasExamPrintEditions } from "@/lib/exam-print";
import {
  isFreePatternVolume,
  patternBookCatalog,
  patternBookHref,
  patternBookSubjectCount,
} from "@/lib/pattern-books/catalog";

const exams = [
  {
    href: "/history/intro",
    learnHref: "/history",
    eyebrow: "국가공인 · 한능검 심화",
    title: "한국사능력검정시험",
    accentFrom: "#f0ffe5",
    accentTo: "#f8fff2",
    cta: "한국사 알아보기",
  },
  {
    href: "/public-service/intro",
    learnHref: "/public-service",
    eyebrow: "9급 공무원",
    title: "공무원",
    accentFrom: "#e8f5ff",
    accentTo: "#f4f8ff",
    cta: "공무원 알아보기",
  },
  {
    href: "/real-estate/intro",
    learnHref: "/real-estate",
    lectureHref: "/real-estate/lectures/realestate",
    eyebrow: "제37회 공인중개사",
    title: "공인중개사",
    accentFrom: "#e8faf5",
    accentTo: "#f4fbf8",
    cta: "공인중개사 알아보기",
  },
  {
    href: "/police/intro",
    learnHref: "/police",
    lectureHref: "/police/lectures/constitution",
    eyebrow: "순경 공채",
    title: "경찰공무원",
    accentFrom: "#eef2ff",
    accentTo: "#f7f8ff",
    cta: "경찰 알아보기",
  },
  {
    href: "/english/intro",
    learnHref: "/english",
    eyebrow: "9급 공채 · 국가직 · 지방직",
    title: "공무원 영어",
    accentFrom: "#f6f0ff",
    accentTo: "#fbf8ff",
    cta: "공무원 영어 알아보기",
  },
  {
    href: "/japanese",
    learnHref: "/japanese",
    eyebrow: "히라가나 · 여행 회화 · JLPT · 음성",
    title: "일본어 마스터",
    accentFrom: "#fff4ec",
    accentTo: "#fffdf9",
    cta: "일본어 마스터 시작하기",
  },
  {
    href: "/bible-english",
    learnHref: "/bible-english",
    eyebrow: "BSB 원어민 낭독 · 매일 10구절 · 성경 영어",
    title: "바이블 잉글리시",
    accentFrom: "#e6f6f5",
    accentTo: "#f5fcfb",
    cta: "바이블 잉글리시 시작하기",
  },
  {
    href: "/firefighter/intro",
    learnHref: "/firefighter",
    lectureHref: "/firefighter/lectures/sobang",
    eyebrow: "소방 공채",
    title: "소방공무원",
    // 경찰(226°) 다음 칸 — 따뜻한 앰버로 구분
    accentFrom: "#fff7e8",
    accentTo: "#fffbf2",
    cta: "소방 알아보기",
  },
  {
    href: "/housing/intro",
    learnHref: "/housing",
    eyebrow: "주택관리사보",
    title: "주택관리사",
    accentFrom: "#fff4e8",
    accentTo: "#fffaf4",
    cta: "주택관리사 알아보기",
  },
  {
    href: "/social-worker/intro",
    learnHref: "/social-worker",
    eyebrow: "국가전문자격",
    title: "사회복지사 1급",
    accentFrom: "#fff0f5",
    accentTo: "#fff8fb",
    cta: "사회복지사 알아보기",
  },
  {
    href: "/gugeo/intro",
    learnHref: "/gugeo",
    eyebrow: "9급 공채 · 국가직 · 지방직",
    title: "공무원 국어",
    accentFrom: "#e8f9ff",
    accentTo: "#f4fcff",
    cta: "공무원 국어 알아보기",
  },
  {
    href: "/haengjeongsa/intro",
    learnHref: "/haengjeongsa",
    eyebrow: "국가전문자격 · 1차",
    title: "행정사",
    accentFrom: "#e8faf7",
    accentTo: "#f4fbf9",
    cta: "행정사 알아보기",
  },
  {
    href: "/semusa/intro",
    learnHref: "/semusa",
    eyebrow: "국가전문자격 · 1차",
    title: "세무사",
    accentFrom: "#fff4e8",
    accentTo: "#fffaf4",
    cta: "세무사 알아보기",
  },
  {
    href: "/sanan/intro",
    learnHref: "/sanan",
    eyebrow: "국가전문자격 · 1차",
    title: "산업안전지도사",
    accentFrom: "#fff7e6",
    accentTo: "#fffbf2",
    cta: "산업안전지도사 알아보기",
  },
  {
    href: "/sonhae/intro",
    learnHref: "/sonhae",
    eyebrow: "국가전문자격 · 1차",
    title: "손해평가사",
    accentFrom: "#eefbe8",
    accentTo: "#f6fcf2",
    cta: "손해평가사 알아보기",
  },
  {
    href: "/nomusa/intro",
    learnHref: "/nomusa",
    eyebrow: "국가전문자격 · 1차",
    title: "공인노무사",
    accentFrom: "#eaf1ff",
    accentTo: "#f5f8ff",
    cta: "공인노무사 알아보기",
  },
  {
    href: "/gyeongbi/intro",
    learnHref: "/gyeongbi",
    eyebrow: "국가전문자격 · 1·2차",
    title: "경비지도사",
    accentFrom: "#eef1fa",
    accentTo: "#f6f8fc",
    cta: "경비지도사 알아보기",
  },
  {
    href: "/gamjeong/intro",
    learnHref: "/gamjeong",
    eyebrow: "국가전문자격 · 1차",
    title: "감정평가사",
    accentFrom: "#fbeef2",
    accentTo: "#fdf6f8",
    cta: "감정평가사 알아보기",
  },
  {
    href: "/mullyu/intro",
    learnHref: "/mullyu",
    eyebrow: "국가전문자격",
    title: "물류관리사",
    accentFrom: "#f7f1e8",
    accentTo: "#fbf8f2",
    cta: "물류관리사 알아보기",
  },
  {
    href: "/youth/intro",
    learnHref: "/youth",
    eyebrow: "국가전문자격 · 1·2·3급",
    title: "청소년상담사",
    accentFrom: "#eef7f3",
    accentTo: "#f6fbf9",
    cta: "청소년상담사 알아보기",
  },
] as const satisfies readonly HomeExamCard[];

const STANDALONE_LANGUAGE_APP_IDS = new Set(["japanese", "bible-english"]);
const examsWithPatternBooks = new Set(patternBookCatalog.map((book) => book.site));
const visibleExams: HomeExamCard[] = exams
  .filter((exam) => isPublicExamPathVisible(exam.learnHref))
  .map((exam) => {
    const examId = exam.learnHref.slice(1);
    const isStandaloneApp = STANDALONE_LANGUAGE_APP_IDS.has(examId);
    return {
      ...exam,
      canPrint: !isStandaloneApp && hasExamPrintEditions(examId),
      patternBookHref:
        !isStandaloneApp && examsWithPatternBooks.has(examId)
          ? patternBookHref(examId)
          : undefined,
    };
  });
const visibleNationalExamCount = visibleExams.filter(
  (exam) => !STANDALONE_LANGUAGE_APP_IDS.has(exam.learnHref.slice(1)),
).length;
const patternBookSites = new Set(patternBookCatalog.map((book) => book.site)).size;
const patternBookSubjects = patternBookSubjectCount(patternBookCatalog);
const patternBookFreeSections = patternBookCatalog.reduce(
  (sum, book) =>
    sum +
    book.sectionIdsByVolume.reduce(
      (volSum, ids, index) => (isFreePatternVolume(index) ? volSum + ids.length : volSum),
      0,
    ),
  0,
);

export function PlatformHome() {
  return (
    <div className="noel-home relative overflow-hidden bg-white px-4 py-10 md:py-16">
      <div className="relative mx-auto max-w-[var(--page-max-width)]">
        <section className="noel-hero relative isolate mx-auto mb-10 max-w-5xl overflow-hidden rounded-2xl bg-white px-5 py-8 dark:bg-cream shadow-[0_24px_70px_rgba(0,0,0,0.1)] sm:px-8 sm:py-10 md:px-12 md:py-12" aria-labelledby="platform-home-heading">
          <div className="pointer-events-none absolute -right-14 -top-20 size-56 rounded-full bg-[#b5d9ff]/40 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute bottom-0 right-0 h-1.5 w-28 bg-ios-blue" aria-hidden />
          <ChristmasScene />
          <NewYearHeroBackdrop />
          <div className="noel-copy relative max-w-4xl">
            <NewYearHeroBadge />
            <h1 id="platform-home-heading" className="mt-5 max-w-3xl text-[length:calc(clamp(38px,6vw,56px)*var(--reading-font-scale))] font-light leading-[1.08] tracking-[-0.02em] text-black">
              기출문제와 해설,
              <br className="sm:hidden" /> 봄기출
            </h1>
            <p className="mt-6 max-w-4xl break-keep [overflow-wrap:break-word] text-[length:calc(1rem*var(--reading-font-scale))] font-normal leading-[1.6] tracking-[-0.007em] text-[#595959] dark:text-smoke sm:text-[length:calc(1.125rem*var(--reading-font-scale))] sm:leading-[1.5]">
              <span className="noel-message">메리 크리스마스!<br />올 한 해도 정말 수고 많으셨습니다.</span>
              <span className="ny-message">새해 복 많이 받으세요!<br />2027년, 매일 쌓아 올린 한 문제가 합격의 봄으로 피어나길 응원합니다.</span>
              <span className="noel-original">기출문제는 과거의 시험지가 아니다. 출제자가 무엇을 중요하게 생각하는지 오랜 시간에 걸쳐 기록해 놓은 지도이다.</span>
            </p>
            <form
              action="/search"
              method="get"
              role="search"
              aria-label="전체 기출문제 통합 검색"
              className="mt-6 flex max-w-2xl items-center gap-2 rounded-2xl border border-mist bg-paper/95 p-1.5 shadow-[var(--shadow-subtle)] focus-within:border-[#007AFF] focus-within:ring-2 focus-within:ring-[#007AFF]/20"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ml-2.5 shrink-0 text-fog"
                aria-hidden="true"
              >
                <circle cx="9" cy="9" r="5.5" />
                <path d="m13.2 13.2 3.8 3.8" />
              </svg>
              <input
                type="search"
                name="q"
                placeholder="기출문제·과목·키워드 검색 (예: 민법 2025 49번, 등기, 한국사)"
                aria-label="기출문제 검색어"
                className="min-w-0 flex-1 bg-transparent px-1.5 py-2 font-display text-[14px] text-ink outline-none placeholder:text-fog"
              />
              <button
                type="submit"
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#007AFF] px-4 font-display text-[13px] font-semibold text-white transition-colors hover:bg-[#0066D6]"
              >
                검색
              </button>
            </form>
          </div>
        </section>

        <HomeExamSelection exams={visibleExams} />

        <AdRail coupang spacingClassName="mx-auto mb-10 max-w-5xl" />

        {/* 로그인 시 「나의 학습 홈」, 비로그인 재방문 시 기기 저장 「이어서 풀기」 */}
        <PersonalHomeGate guest={<GuestContinueStudying />} />

        <PastExamPdfSearch />

        <section
          aria-labelledby="platform-overview-heading"
          className="mx-auto mt-14 max-w-5xl space-y-6 rounded-2xl border border-mist bg-paper p-6 sm:p-8"
        >
          <div>
            <p className="font-display text-[12px] font-semibold tracking-[0.06em] text-electric-blue">
              봄기출 학습 안내
              <NewYearOverviewAccent />
            </p>
            <h2
              id="platform-overview-heading"
              className="mt-1.5 font-display text-[22px] font-semibold leading-snug text-ink sm:text-[26px]"
            >
              {visibleNationalExamCount}개 국가시험 기출을 자체 해설과 출제 패턴으로 정리합니다
            </h2>
            <p className="mt-3 font-display text-body-sm leading-relaxed text-smoke">
              봄기출은 공무원·공인중개사·경찰·소방·한국사능력검정시험·세무사·공인노무사 등{" "}
              {visibleNationalExamCount}개 주요 국가시험의 연도별 기출문제를 한곳에 모으고,
              선지마다 정오의 근거를 직접 작성·검수한 학습 플랫폼입니다. 홈페이지의 기출문제와
              선지별 해설, 회차 요약, 패턴 기본서 무료 1권, 기출 원본 PDF는 로그인 없이 바로
              열람할 수 있습니다.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-mist bg-white p-5">
              <h3 className="font-display text-[16px] font-semibold text-ink">
                1. 선지별 자체 해설과 법령 근거
              </h3>
              <p className="mt-2 font-display text-body-sm leading-relaxed text-smoke">
                정답 번호만 알려 주지 않고, 각 선지가 왜 옳고 틀린지 관련 법령 조문과
                판례·핵심 개념을 기준으로 설명합니다. 출제 이후 바뀐 법령은 「개정반영」
                표시와 함께 현행 기준을 구분해 안내합니다.
              </p>
            </article>
            <article className="rounded-2xl border border-mist bg-white p-5">
              <h3 className="font-display text-[16px] font-semibold text-ink">
                2. 패턴 기본서와 기출 올인원 개념
              </h3>
              <p className="mt-2 font-display text-body-sm leading-relaxed text-smoke">
                {patternBookSites}개 시험 {patternBookSubjects}과목의{" "}
                <Link href="/pattern-books" className="font-semibold text-carbon underline underline-offset-2">
                  패턴 기본서
                </Link>
                는 각 과목 1권({patternBookFreeSections.toLocaleString("ko-KR")}절)을 무료로
                공개합니다.{" "}
                <Link href="/english/concepts/gong9" className="font-semibold text-carbon underline underline-offset-2">
                  공무원 영어 구문 올인원
                </Link>
                과{" "}
                <Link href="/history/library" className="font-semibold text-carbon underline underline-offset-2">
                  한국사 사료 도서관
                </Link>
                도 웹에서 바로 읽을 수 있습니다.
              </p>
            </article>
            <article className="rounded-2xl border border-mist bg-white p-5">
              <h3 className="font-display text-[16px] font-semibold text-ink">
                3. 단원 출제 비중과 매일 10문제
              </h3>
              <p className="mt-2 font-display text-body-sm leading-relaxed text-smoke">
                각 시험 허브와 과목 페이지에서 실제 기출을 직접 집계한 단원별 출제 비중을
                확인할 수 있습니다. 매일 10문제와 회차별 요약 화면으로 취약 단원을 반복
                복습하고, 원문 확인이 필요하면 기출 원본 PDF를 바로 열어 비교할 수 있습니다.
              </p>
            </article>
          </div>

          <div className="border-t border-mist pt-5 font-display text-[13px] leading-relaxed text-smoke">
            <p>
              <strong className="font-semibold text-ink">출처 및 운영 원칙:</strong>{" "}
              봄기출은 시험 시행기관(인사혁신처·한국산업인력공단·경찰청·국사편찬위원회 등)과
              별개로 운영하는 독립 학습 서비스입니다. 기출 지문·보기의 저작권은 각 시행기관에
              있으며, 선지별 해설·개념 정리·패턴 기본서·단원 분류는 봄기출이 직접 작성·편집합니다.
              해설 오류나 출처 수정 요청은{" "}
              <Link href="/contact" className="font-semibold text-carbon underline underline-offset-2">
                문의하기
              </Link>
              로 보내 주시면 검토 후 반영합니다. 자세한 운영 정보는{" "}
              <Link href="/about" className="font-semibold text-carbon underline underline-offset-2">
                봄기출 소개
              </Link>
              에서 확인할 수 있습니다.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
