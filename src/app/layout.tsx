import { WebStudyTracker } from "@/components/web-study/WebStudyTracker";
import "@/styles/web-study.css";
import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Outfit, Caveat } from "next/font/google";
import { ChristmasSeason, ChristmasTrim, ChristmasFooter } from "@/components/holiday/Christmas";
import { NewYearSeason, NewYearTrim, NewYearFooter } from "@/components/holiday/NewYear";
import "@/styles/christmas.css";
import "@/styles/newyear.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ChatShell } from "@/components/chat/ChatShell";
import { VisitTracker } from "@/components/analytics/VisitTracker";
import {
  SITE_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  SITE_URL,
  GA_MEASUREMENT_ID,
} from "@/lib/constants";
import { buildOrganizationJsonLd } from "@/lib/seo";
import { isPublicExamVisible } from "@/lib/public-exam-visibility";
import { appearanceInitScript } from "@/lib/appearance";
import { stylesheetRecoveryScript } from "@/lib/navigation-recovery";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["600"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    types: {
      "application/rss+xml": `${SITE_URL}/rss.xml`,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  other: {
    "google-adsense-account": "ca-pub-2810884671058928",
  },
  keywords: [
    "봄기출",
    "기출문제",
    "기출 해설",
    "무료 기출문제",
    "공무원 기출문제",
    "9급 공무원",
    "국가직 기출문제",
    "지방직 기출문제",
    "공인중개사 기출문제",
    "공인중개사 시험",
    "경찰공무원 기출문제",
    "순경 공채",
    "소방공무원 기출문제",
    "소방학개론",
    "주택관리사 기출문제",
    "주택관리사보",
    "사회복지사 1급 기출문제",
    ...(isPublicExamVisible("history")
      ? [
          "한국사능력검정시험",
          "한능검",
          "한국사능력검정시험 심화",
          "한국사능력검정 기출문제",
          "한국사능력검정시험 기출문제",
        ]
      : []),
    "공무원 영어 기출문제",
    "공무원 국어 기출문제",
    "행정사 기출문제",
    "세무사 기출문제",
    "세무사 1차",
    "공인노무사 기출문제",
    "손해평가사 기출문제",
    "산업안전지도사 기출문제",
    "산업안전보건법령",
    "경비지도사 기출문제",
    "감정평가사 기출문제",
    "감정평가사 1차 기출문제",
    "물류관리사 기출문제",
    "청소년상담사 기출문제",
    "청소년상담사 1급",
    "기출 원본 PDF",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "education",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
  icons: {
    // 아이콘 선언은 rel="icon" 하나만 둔다(네이버는 같은 아이콘 선언이 여럿이면 반영하지 않을 수 있다).
    // 네이버는 7월 초 Next 기본 아이콘(검은 삼각형)을 /favicon.ico 주소로 붙들고 있어, 새 파일 이름으로 다시 받게 한다.
    // /favicon.ico 파일은 브라우저 기본 요청용으로 그대로 둔다(같은 그림).
    icon: [
      {
        url: `${SITE_URL}/brand/bomgichul-favicon-v3.ico`,
        sizes: "16x16 32x32 48x48 64x64 96x96 128x128 256x256",
        type: "image/x-icon",
      },
    ],
    apple: [
      {
        url: `${SITE_URL}/brand/bomgichul-apple-icon.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "봄기출 | 기출 학습의 모든것",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/twitter-image"],
  },
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION
      ? { google: process.env.GOOGLE_SITE_VERIFICATION }
      : {}),
    // Next.js Verification 타입에 naver 키가 없어 other로 동일 메타 출력
    other: {
      "naver-site-verification": "6eb3690f67ceb4d2281d99222586a31063d2a955",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${outfit.variable} ${caveat.variable} h-full antialiased`}
    >
      {/* 소유 확인은 metadata의 google-adsense-account와 ads.txt로 유지한다.
          광고 스크립트는 활성화된 콘텐츠 슬롯에서만 불러온다. */}
      <head>
        <script id="bom-style-recovery" dangerouslySetInnerHTML={{ __html: stylesheetRecoveryScript }} />
        <script id="bomgichul-appearance" dangerouslySetInnerHTML={{ __html: appearanceInitScript }} />
        {/* Reserve space before hydration on the same two Korean calendar days as ChristmasSeason. */}
        <script id="bom-winter-layout" dangerouslySetInnerHTML={{ __html:
          'if (/^12-2[45]$/.test(new Date(Date.now()+32400000).toISOString().slice(5,10))) document.documentElement.setAttribute("data-winter","")',
        }} />
        {/* Reserve space before hydration during KST Dec 26 - Jan 15 for NewYearSeason. */}
        <script id="bom-newyear-layout" dangerouslySetInnerHTML={{ __html:
          'if (/^(12-(2[6-9]|3[01])|01-(0[1-9]|1[0-5]))$/.test(new Date(Date.now()+32400000).toISOString().slice(5,10))) document.documentElement.setAttribute("data-newyear","")',
        }} />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildOrganizationJsonLd()),
          }}
        />
        <ChristmasSeason>
          <NewYearSeason>
            <Header />
            <ChristmasTrim />
            <NewYearTrim />
            <main className="flex-1">{children}</main>
            <ChristmasFooter />
            <NewYearFooter />
            <Footer />
          </NewYearSeason>
        </ChristmasSeason>
        <ChatShell />
        <VisitTracker /><WebStudyTracker />
      </body>
      <GoogleAnalytics gaId={GA_MEASUREMENT_ID} />
    </html>
  );
}
