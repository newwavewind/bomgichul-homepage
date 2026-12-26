import type { NextConfig } from "next";
import path from "node:path";
import codeData from "./scripts/cloudflare/code-data.json";
import { withBotId } from "botid/next/config";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/exam-track/english-study": ["./data/english-study/*.json.gz"],
    "/api/exam-track/english-wordbook-rank": ["./data/english-study/wordbook.json.gz"],
    "/english/concepts/gong9/**": ["./data/english-study/syntax-practice.json.gz"],
    "/history/library": ["./data/history-library/*.json.gz"],
    "/api/pc-access/history-library": ["./data/history-library/records.json.gz", "./data/history-library/catalogue.json.gz"],
    "/api/pc-access/history-figures/**": ["./data/history-library/media/*"],
    "/pattern-books/**": ["./data/pattern-books/*.json.gz"],
    "/api/pc-access/pattern-book-figures/**": ["./data/pattern-books/firefighter--*.json.gz", "./data/pattern-books/media/**/*"],
    "/api/exam-sources": ["./data/exam-source-previews.json.gz", "./data/history-source-previews.json.gz"],
    "/api/pc-access/study": ["./data/pc-pro-study/*.json.gz"],
    "/api/pc-access/question-data": [
      "./data/pc-pro-notes/*.json.gz", "./data/pc-pro-glossary/*.json.gz", "./data/pc-pro-question-traps.json.gz",
    ],
    "/api/pc-access/lecture/**": ["./data/police-pro-lectures/*.json", "./data/real-estate-pro-lectures/*.json", "./data/firefighter-pro-lectures/*.json"],
  },
  outputFileTracingExcludes: {
    "/api/exam-sources": ["./data/history-library/**", "./data/pc-pro-*/**", "./data/pc-pro-question-traps.json.gz"],
    "/history/library": ["./data/history-library/media/**"],
    "/api/pc-access/history-library": ["./data/history-library/media/**"],
    "/api/pc-access/history-figures/**": ["./data/history-library/*.json.gz"],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/japanese",
          destination: "/japanese/index.html",
        },
        {
          source: "/japanese/",
          destination: "/japanese/index.html",
        },
        {
          source: "/bible-english",
          destination: "/bible-english/index.html",
        },
        {
          source: "/bible-english/",
          destination: "/bible-english/index.html",
        },
        {
          source: "/api/pc-access/study",
          destination: "/api/pc-access/question-data",
          has: [{ type: "query", key: "feature", value: "(?:question|glossary|term-exam|notebook)" }],
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // Confirmed successors of retired concept pages.
      {
        source: "/public-service/concepts/gyojeonghak/gjh-corr-history",
        destination: "/public-service/concepts/gyojeonghak/hp-haenghyeongsa",
        permanent: true,
      },
      {
        source: "/public-service/concepts/gyojeonghak/gjh-private-prison",
        destination: "/public-service/concepts/gyojeonghak/my-minyeong-gyodoso",
        permanent: true,
      },
      {
        source: "/public-service/concepts/gyojeonghak/gjh-labeling",
        destination: "/public-service/concepts/gyojeonghak/bj-nakin-sanghojagyong",
        permanent: true,
      },
      {
        source: "/public-service/concepts/gyojeonghak/gjh-treatment-custody",
        destination: "/public-service/concepts/gyojeonghak/cg-chiryogamho",
        permanent: true,
      },
      {
        source: "/public-service/concepts/gyojeonghak/gjh-remedy",
        destination: "/public-service/concepts/gyojeonghak/hj-gwolli-guje-jojik",
        permanent: true,
      },
      {
        source: "/public-service/concepts/gyojeonghak/gjh-diversion",
        destination: "/public-service/concepts/gyojeonghak/hb-diversion",
        permanent: true,
      },
      {
        source: "/public-service/concepts/sobang/fire-yeonso-hyeongtae",
        destination: "/firefighter/concepts/sobang/sb-yeonso-hyeongtae",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/sobang/fire-yeonso-hyeongtae",
        destination: "/firefighter/concepts/sobang/sb-yeonso-hyeongtae",
        permanent: true,
      },
      {
        source: "/public-service/concepts/sobang/fire-yuryu-hwajae",
        destination: "/firefighter/concepts/sobang/sb-hwajae-iron",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/sobang/fire-yuryu-hwajae",
        destination: "/firefighter/concepts/sobang/sb-hwajae-iron",
        permanent: true,
      },
      {
        source: "/public-service/concepts/sobang/fire-bunmal",
        destination: "/firefighter/concepts/sobang/sb-sohwa-iron",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/sobang/fire-bunmal",
        destination: "/firefighter/concepts/sobang/sb-sohwa-iron",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/haengjeongbeop/halb-319",
        destination: "/public-service/concepts/haengjeongbeop/halb-319",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/haengjeongbeop/halb-307",
        destination: "/public-service/concepts/haengjeongbeop/halb-307",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/haengjeongbeop/halb-324",
        destination: "/public-service/concepts/haengjeongbeop/halb-324",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/haengjeongbeop/halb-202",
        destination: "/public-service/concepts/haengjeongbeop/halb-202",
        permanent: true,
      },
      {
        source: "/firefighter/concepts/haengjeongbeop/halb-316",
        destination: "/public-service/concepts/haengjeongbeop/halb-316",
        permanent: true,
      },
      // Play Console 등 예전 privacy.html 경로 호환
      { source: "/privacy.html", destination: "/privacy", permanent: true },
    ];
  },

  // Cursor 미리보기는 127.0.0.1 로 열고, next dev 는 localhost 로 떠서
  // 클라이언트 JS·HMR 이 막히면 버튼 클릭이 아무 반응 없게 된다.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    localPatterns: [
      { pathname: "/**", search: "" },
      { pathname: "/ranks/**", search: "?v=2" },
    ],
  },
  experimental: {
    // pattern-book.module.css(46KB) 같은 페이지 전용 CSS 모듈이 공용 글로벌 CSS 청크로
    // 합쳐져 홈·기출 상세 등 무관한 라우트로 새어 나가는 현상을 원천 차단한다.
    cssChunking: false,
  },
  // Prefer webpack for local preview: nested large trees + Turbopack watch can
  // hit EMFILE and make every route resolve as 404.
  turbopack: {},
  webpack: (config, { dev, isServer }) => {
    if (process.env.NEXT_PUBLIC_HOSTING === "cloudflare" && isServer && !dev) {
      // Cloudflare 빌드(webpack)만: 워커 압축 10MB 한도에 맞추려고 큰 데이터를 서버 번들에서 뺀다.
      // 서버에서 읽는 데이터는 R2 에서 요청 전에 읽어 둔다(src/lib/data-store/state.ts). 브라우저 번들은 그대로다.
      config.module.rules.unshift(
        {
          test: /[\\/]data[\\/].+\.json$/,
          exclude: /node_modules/,
          type: "javascript/auto",
          use: [{ loader: path.join(process.cwd(), "cloudflare/data-stub-loader.cjs") }],
        },
        {
          test: new RegExp(codeData.files.map(file => file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("/", "[\\\\/]")).join("|") + "$"),
          use: [{ loader: path.join(process.cwd(), "cloudflare/code-data-loader.cjs") }],
        },
      );
      // 브라우저에서만 쓰는 무거운 라이브러리(useEffect 안에서 import). 서버 번들에는 빈 모듈로 둔다.
      config.resolve.alias = { ...config.resolve.alias, mermaid: false, "pdfjs-dist": false };
    }
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          "**/node_modules/**",
          "**/.git/**",
          "**/.next/**",
          "**/ox-quiz-app/**",
          "**/public/japanese/**",
          "**/public/bible-english/**",
        ],
      };
    }
    return config;
  },
};

// Vercel BotID 는 Vercel 에서만 돈다. Cloudflare 빌드(NEXT_PUBLIC_HOSTING=cloudflare)에서는 뺀다.
const onCloudflare = process.env.NEXT_PUBLIC_HOSTING === "cloudflare";

export default onCloudflare ? nextConfig : withBotId(nextConfig);
