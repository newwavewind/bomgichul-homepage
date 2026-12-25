import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PUBLISHER_CONTACT_EMAIL } from "@/lib/constants";
import { buildExplanationOverview } from "@/components/exam/ExamQuestionSeoExplanations";
import { ExamSeoExplanationDetails } from "@/components/exam/ExamSeoExplanationDetails";
import { metadata as cardsMetadata } from "@/app/cards/layout";
import { generateMetadata as printExamsMetadata } from "@/app/print-exams/page";
import { generateMetadata as pcProSiteMetadata } from "@/app/pc-pro/[site]/page";
import { buildDiaryMetadata } from "@/app/diary/diary-board";
import { dailyRanksMetadata, dailyResultMetadata } from "@/components/daily/DailyScreens";
import { hasPublicDiaryContent } from "@/lib/exam-track/public-listing-content";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/exam-track/public-listing-content", () => ({
  hasPublicListingContent: vi.fn().mockResolvedValue(true),
  hasPublicDiaryContent: vi.fn(),
}));
vi.mock("@/lib/supabase/env", () => ({ isSupabaseConfigured: () => false }));

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  vi.mocked(hasPublicDiaryContent).mockReset().mockResolvedValue(false);
});

describe("AdSense content and indexing readiness", () => {
  it("marks thin interactive tools, CSR gallery, paywall linkers, and empty diaries noindex", async () => {
    expect(cardsMetadata.robots).toMatchObject({ index: false, follow: true });

    const printMeta = await printExamsMetadata({ searchParams: Promise.resolve({ exam: "police" }) });
    expect(printMeta.robots).toMatchObject({ index: false, follow: true });
    expect(printMeta.alternates?.canonical).toBe("/print-exams");

    const pcProMeta = await pcProSiteMetadata({
      params: Promise.resolve({ site: "semusa" }),
      searchParams: Promise.resolve({}),
    });
    expect(pcProMeta.robots).toMatchObject({ index: false, follow: true });
    expect(pcProMeta.alternates?.canonical).toBe("/pc-pro/semusa");

    const ranksMeta = await dailyRanksMetadata("police");
    expect(ranksMeta.robots).toMatchObject({ index: false, follow: true });

    const resultMeta = await dailyResultMetadata("police", Promise.resolve({}));
    expect(resultMeta.robots).toMatchObject({ index: false, follow: true });

    const emptyDiary = await buildDiaryMetadata({
      searchParams: Promise.resolve({}),
      scope: "police",
    });
    expect(emptyDiary.robots).toMatchObject({ index: false, follow: true });

    vi.mocked(hasPublicDiaryContent).mockResolvedValueOnce(true);
    const activeDiary = await buildDiaryMetadata({
      searchParams: Promise.resolve({}),
      scope: "police",
    });
    expect(activeDiary.robots).toBeUndefined();
  });

  it("renders non-spoiler editorial overview and clickable summary on question pages", () => {
    const overview = buildExplanationOverview(
      {
        year: 2026,
        questionNo: 1,
        sourceCode: "1차",
        category: "경찰의 개념",
        correctChoice: 3,
        explanationSummary: "【개정반영】 대륙법계와 영미법계 구분을 묻는 문항입니다.",
        items: [
          { key: "1", text: "선지 1", explanation: "해설 1", sources: [{ label: "경찰관 직무집행법 제2조" }] },
          { key: "2", text: "선지 2", explanation: "해설 2" },
          { key: "3", text: "선지 3", explanation: "해설 3" },
          { key: "4", text: "선지 4", explanation: "해설 4" },
        ],
      },
      "경찰학",
      "1차",
    );

    expect(overview.choiceExplanationCount).toBe(4);
    expect(overview.sourceCount).toBe(1);
    expect(overview.hasRevision).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(
        ExamSeoExplanationDetails,
        {
          subject: "police:police-science:1차",
          year: 2026,
          questionNo: 1,
          externallyToggled: true,
          overview,
        },
        React.createElement("div", null, "해설 본문"),
      ),
    );
    expect(html).toContain("봄기출 자체 해설 구성");
    expect(html).toContain("선지 4개 해설");
    expect(html).toContain("관련 근거 1건");
    expect(html).toContain("개정반영");
    expect(html).toContain("정답·선지별 해설 바로 보기");
    expect(html).not.toContain('class="hidden');
  });

  it("publishes direct contact email on /contact and /about without requiring login", () => {
    const contactSrc = readFileSync("src/app/contact/page.tsx", "utf8");
    const aboutSrc = readFileSync("src/app/about/page.tsx", "utf8");
    expect(contactSrc).toContain("PUBLISHER_CONTACT_EMAIL");
    expect(contactSrc).toContain("mailto:");
    expect(aboutSrc).toContain("PUBLISHER_CONTACT_EMAIL");
    expect(PUBLISHER_CONTACT_EMAIL).toContain("@");
  });
});
