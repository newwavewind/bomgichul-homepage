import { initBotId } from "botid/client/core";

// Vercel BotID 는 Vercel 에서만 쓴다. Cloudflare 빌드에서는 이 줄이 빠진다.
if (process.env.NEXT_PUBLIC_HOSTING !== "cloudflare") {
  try {
    initBotId({
      protect: [
        { path: "/api/analytics/visit", method: "POST" },
      ],
    });
  } catch {
    // 분석 기능 실패가 사이트 이용을 방해하지 않게 합니다.
  }
}
