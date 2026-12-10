import { describe, expect, it, vi } from "vitest";

// 화면 몸통(대시보드·서버 액션·로그인)은 제목 시험과 상관없어 빈 것으로 바꾼다.
vi.mock("@/components/daily/DailyProgressDashboard", () => ({ DailyProgressDashboard: () => null }));
vi.mock("@/components/daily/DailyWrongNotebookDashboard", () => ({ DailyWrongNotebookDashboard: () => null }));
vi.mock("@/lib/daily-challenge/actions", () => ({}));
vi.mock("@/lib/daily-challenge/pool", () => ({}));
vi.mock("@/lib/auth", () => ({}));

const { dailyProgressMetadata } = await import("./DailyProgressScreen");
const { dailyWrongNotebookMetadata } = await import("./DailyWrongNotebookScreen");

describe("매일 10문제 현황·오답노트 제목", () => {
  // 루트 레이아웃 title.template(「%s | 봄기출」)이 끝을 붙이므로 여기서는 붙이지 않는다.
  it.each(["nomusa", "real-estate", "public-service"])("%s 제목에 봄기출을 넣지 않는다", (slug) => {
    for (const metadata of [dailyProgressMetadata(slug), dailyWrongNotebookMetadata(slug)]) {
      expect(String(metadata.title)).not.toContain("봄기출");
    }
  });
});
