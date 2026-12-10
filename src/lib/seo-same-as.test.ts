import { describe, expect, it } from "vitest";
import { buildOrganizationJsonLd, organizationSameAs } from "@/lib/seo";
import { STORE_APPS, storeLinksForBundle } from "@/lib/pc-access/app-store-links";

describe("Organization sameAs", () => {
  it("정본 app-store-links 의 공개 스토어 주소를 겹침 없이 모두 싣는다", () => {
    const sameAs = organizationSameAs();
    const expected = Object.keys(STORE_APPS)
      .map(storeLinksForBundle)
      .flatMap((links) => [links.ios, links.android])
      .filter((url): url is string => Boolean(url));
    expect(new Set(sameAs).size).toBe(sameAs.length);
    expect([...sameAs].sort()).toEqual([...new Set(expected)].sort());
    expect(buildOrganizationJsonLd().sameAs).toEqual(sameAs);
  });

  it("App Store 주소를 먼저, Google Play 주소를 뒤에 둔다", () => {
    const sameAs = organizationSameAs();
    const firstPlay = sameAs.findIndex((url) => url.startsWith("https://play.google.com/"));
    expect(firstPlay).toBeGreaterThan(0);
    expect(sameAs.slice(0, firstPlay).every((url) => url.startsWith("https://apps.apple.com/"))).toBe(true);
    expect(sameAs.slice(firstPlay).every((url) => url.startsWith("https://play.google.com/"))).toBe(true);
  });

  it("검수 때 빠졌던 앱이 들어 있고, 공개 페이지가 없는 물류 iOS 는 없다", () => {
    const sameAs = organizationSameAs();
    expect(sameAs).toContain("https://apps.apple.com/kr/app/id6833074462"); // 사료 한국사
    expect(sameAs).toContain("https://apps.apple.com/kr/app/id6824690861"); // 청소년상담사
    expect(sameAs).toContain("https://play.google.com/store/apps/details?id=com.sanghyun.firefighter");
    expect(sameAs).toContain("https://play.google.com/store/apps/details?id=com.sanghyun.mullyu");
    expect(sameAs).not.toContain("https://apps.apple.com/kr/app/id6824469828");
  });
});
