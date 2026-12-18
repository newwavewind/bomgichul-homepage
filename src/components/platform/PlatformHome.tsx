import Link from "next/link";
import { PastExamPdfSearch } from "@/components/platform/PastExamPdfSearch";
import { PersonalHomeGate } from "@/components/platform/PersonalHomeGate";
import {
  HomeExamSelection,
  type HomeExamCard,
} from "@/components/platform/HomeExamSelection";
import { AdRail } from "@/components/ads/AdRail";
import { isPublicExamPathVisible } from "@/lib/public-exam-visibility";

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

const visibleExams = exams.filter((exam) => isPublicExamPathVisible(exam.learnHref));

export function PlatformHome() {
  return (
    <div className="relative overflow-hidden bg-white px-4 py-10 md:py-16">
      <div className="relative mx-auto max-w-[var(--page-max-width)]">
        <section className="relative isolate mx-auto mb-10 max-w-5xl overflow-hidden rounded-2xl bg-white px-5 py-8 dark:bg-cream shadow-[0_24px_70px_rgba(0,0,0,0.1)] sm:px-8 sm:py-10 md:px-12 md:py-12" aria-labelledby="platform-home-heading">
          <div className="pointer-events-none absolute -right-14 -top-20 size-56 rounded-full bg-[#b5d9ff]/40 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute bottom-0 right-0 h-1.5 w-28 bg-ios-blue" aria-hidden />
          <div className="relative max-w-4xl">
            <h1 id="platform-home-heading" className="mt-5 max-w-3xl text-[length:calc(clamp(38px,6vw,56px)*var(--reading-font-scale))] font-light leading-[1.08] tracking-[-0.02em] text-black">
              기출문제와 해설,
              <br className="sm:hidden" /> 봄기출
            </h1>
            <p className="mt-6 max-w-4xl text-[length:calc(1rem*var(--reading-font-scale))] font-normal leading-[1.6] tracking-[-0.007em] text-[#595959] dark:text-smoke sm:text-[length:calc(1.125rem*var(--reading-font-scale))] sm:leading-[1.5]">
              기출문제는 과거의 시험지가 아니다. 출제자가 무엇을 중요하게 생각하는지 오랜 시간에 걸쳐 기록해 놓은 지도이다.
            </p>
          </div>
        </section>

        <HomeExamSelection exams={visibleExams} />

        <nav aria-label="무료 학습 자료" className="mx-auto mb-10 flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-3 border-t border-mist px-2 pt-5 text-body-sm font-medium text-carbon">
          <Link href="/exam/realestate/2026/1" className="underline-offset-4 hover:underline">
            대표 기출 해설 <span aria-hidden="true">›</span>
          </Link>
          <Link href="/pattern-books" className="underline-offset-4 hover:underline">
            무료 패턴 기본서 <span aria-hidden="true">›</span>
          </Link>
        </nav>

        <AdRail coupang spacingClassName="mx-auto mb-10 max-w-5xl" />

        {/* 로그인 시에만 「나의 학습 홈」 — 손님 환영판은 제거 */}
        <PersonalHomeGate guest={null} />

        <PastExamPdfSearch />
      </div>
    </div>
  );
}
