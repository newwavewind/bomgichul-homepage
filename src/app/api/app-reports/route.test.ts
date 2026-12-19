import { beforeEach, describe, expect, it, vi } from "vitest";
import { detectReportDevice, reportDeviceLabel } from "@/lib/app-report-device";
import { POST } from "./route";

const { insertPost, insertDevice } = vi.hoisted(() => ({
  insertPost: vi.fn(),
  insertDevice: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  ensureAppReportAuthorId: async () => "bot",
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "posts") return { insert: insertPost };
      if (table === "app_report_devices") return { insert: insertDevice };
      throw new Error("Unexpected table");
    },
  }),
}));

describe("앱 제보 기기 분류", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)", "애플"],
    ["Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X)", "애플"],
    ["Mozilla/5.0 (Linux; Android 15; SM-S938N Build/AP3A; wv)", "갤럭시"],
    ["Mozilla/5.0 (Linux; Android 14; SM-X910 Build/UP1A; wv)", "갤럭시"],
    ["Mozilla/5.0 (Linux; Android 10; K) SamsungBrowser/25", "안드로이드"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 9)", "안드로이드"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/605", "확인 불가"],
    ["", "확인 불가"],
  ])("%s → %s", (ua, label) => {
    const device = detectReportDevice(new Headers({ "user-agent": ua }));
    expect(reportDeviceLabel(device ?? undefined)).toBe(label);
  });

  it("모델 힌트와 iOS 앱 출처를 인식한다", () => {
    expect(detectReportDevice(new Headers({
      "sec-ch-ua-platform": '"Android"',
      "sec-ch-ua-model": '"SM-F966N"',
    }))).toBe("galaxy");
    expect(detectReportDevice(new Headers({ origin: "capacitor://localhost" }))).toBe("apple");
  });
});

describe("제보 등록", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insertPost.mockReturnValue({
      select: () => ({ single: async () => ({ data: { id: "post" }, error: null }) }),
    });
    insertDevice.mockResolvedValue({ error: null });
  });

  function submit(type: string, ua: string) {
    return POST(new Request("https://www.bomgichul.com/api/app-reports", {
      method: "POST",
      headers: { "user-agent": ua },
      body: JSON.stringify({ type, title: "제목", content: "본문" }),
    }));
  }

  it.each([
    ["error", "bug", "Android 15; SM-S938N", "galaxy"],
    ["feedback", "feedback", "iPhone", "apple"],
  ])("%s의 기기 종류만 별도로 저장한다", async (type, category, ua, device) => {
    const response = await submit(type, ua);
    expect(insertPost).toHaveBeenCalledWith({
      author_id: "bot", category, community_scope: "real_estate", title: "제목", content: "본문",
    });
    expect(insertDevice).toHaveBeenCalledWith({ post_id: "post", device });
    expect(await response.json()).toEqual({ ok: true, id: "post", url: expect.any(String) });
  });

  it("기기를 모르면 게시글만 등록한다", async () => {
    expect((await submit("error", "")).status).toBe(200);
    expect(insertDevice).not.toHaveBeenCalled();
  });

  it("기기 기록에 실패해도 등록된 글은 성공으로 응답한다", async () => {
    insertDevice.mockRejectedValueOnce(new Error("offline"));
    expect((await submit("feedback", "iPhone")).status).toBe(200);
    expect(insertPost).toHaveBeenCalledTimes(1);
  });
});
