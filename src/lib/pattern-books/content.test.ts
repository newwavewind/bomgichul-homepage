import { beforeEach, describe, expect, it, vi } from "vitest";
import { patternBookAccess } from "./access";
import { patternBookContents, patternSectionForViewer } from "./content";
import { patternReadingSpread } from "./reading";
import type { PatternBook } from "./types";
import { hasPcPro } from "@/lib/pc-access/pro";
import { getPcViewer } from "@/lib/pc-access/session";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/pc-access/pro", () => ({ hasPcPro: vi.fn() }));
vi.mock("@/lib/pc-access/session", () => ({ getPcViewer: vi.fn() }));

const rule = {
  id: "r1", number: 1, title: "고인돌", statement: "무료 패턴 본문", concept: ["핵심 개념"],
  references: [
    { id: "sample-exam", label: "제77회 1번", stem: "무료 발문" },
    { id: "connected-exam", label: "제80회 1번", stem: "보호 발문", answer: "①", proOnly: true },
  ],
  saryoIds: ["saryo-a", "saryo-gone"],
};

const legacySample = { id: "marked", title: "앱 미리보기 절", intro: ["보호 개괄"], examFocus: [], freePreview: true, rules: [] };

const book: PatternBook = {
  saryoCards: { "saryo-a": { id: "saryo-a", title: "사료 가", src: "https://example.test/saryo/a.webp", alt: "" } },
  site: "history", id: "simhwa", title: "사료한국사", examTitle: "한국사능력검정시험", offerIds: ["history-history"],
  volumes: [
    { id: "early", title: "선사 시대", sections: [
      { id: "sample", title: "청동기", intro: ["공개 개괄"], examFocus: ["무료 출제 포인트"], rules: [rule] },
      { id: "iron", title: "철기", intro: [], examFocus: [], rules: [] },
      { id: "early-tables-and-numbers", title: "대비표", intro: [], examFocus: [], rules: [] },
    ] },
    { id: "ancient", title: "삼국 시대", sections: [
      { id: "paid", title: "고구려", intro: ["보호 개괄"], examFocus: ["보호 출제 포인트"], rules: [{ ...rule, statement: "보호 패턴 본문" }] },
      legacySample,
    ] },
  ],
};

describe("pattern book server projection", () => {
  it("exposes the table of contents without exposing the locked section text", () => {
    const contents = patternBookContents(book, false);
    expect(contents.volumes[1].sections[0]).toMatchObject({ locked: true, title: "고구려" });
    expect(JSON.stringify(contents)).not.toMatch(/보호 개괄|보호 패턴 본문|보호 출제 포인트/);
    expect(patternSectionForViewer(book, "paid", false)).toEqual({ title: "고구려", section: undefined });
    expect(contents.volumes[1].sections[1].locked).toBe(true);
    expect(patternSectionForViewer(book, "marked", false)).toEqual({ title: "앱 미리보기 절", section: undefined });
    expect(patternSectionForViewer(book, "paid", true)?.section?.intro).toEqual(["보호 개괄"]);
    expect(patternSectionForViewer(book, "missing", true)).toBeNull();
  });

  it("keeps free links and strips embedded Pro question bodies for unentitled users", () => {
    const references = patternSectionForViewer(book, "sample", false)?.section?.rules[0].references;
    expect(references?.[0].stem).toBe("무료 발문");
    expect(references?.[1]).toEqual({ id: "connected-exam", label: "제80회 1번", proOnly: true });
    expect(patternSectionForViewer(book, "sample", true)?.section?.rules[0].references?.[1].stem).toBe("보호 발문");
  });

  it("resolves related source cards from the book's card map for readable sections only", () => {
    expect(patternSectionForViewer(book, "sample", false)?.section?.rules[0].saryo?.map(item => item.id)).toEqual(["saryo-a"]);
    expect(patternSectionForViewer(book, "sample", false)?.section?.rules[0].saryoIds).toBeUndefined();
    expect(patternSectionForViewer(book, "paid", false)?.section).toBeUndefined();
  });

  it("attaches the source article summary to readable sections only", () => {
    const withArticles: PatternBook = {
      ...book,
      sourceArticles: { "https://example.test/a": { summary: "시험 범위 요약", facts: ["사실 하나"] } },
      volumes: book.volumes.map(volume => ({ ...volume, sections: volume.sections.map(section => ({
        ...section,
        backgroundSources: [{ label: "근거 가", href: "https://example.test/a", body: "뜻" }],
        rules: section.rules.map(item => ({ ...item, sources: [{ label: "근거 가", href: "https://example.test/a", point: "이어지는 대목" }, { label: "근거 나", href: "https://example.test/b" }] })),
      })) })),
    };
    const section = patternSectionForViewer(withArticles, "sample", false)?.section;
    expect(section?.backgroundSources?.[0]).toMatchObject({ body: "뜻", summary: "시험 범위 요약", facts: ["사실 하나"] });
    expect(section?.rules[0].sources).toEqual([
      { label: "근거 가", href: "https://example.test/a", point: "이어지는 대목", summary: "시험 범위 요약", facts: ["사실 하나"] },
      { label: "근거 나", href: "https://example.test/b" },
    ]);
    expect(patternSectionForViewer(withArticles, "paid", false)).toEqual({ title: "고구려", section: undefined });
  });

  it("pairs sections in edition order and keeps the purchase boundary on the facing page", () => {
    const contents = patternBookContents(book, false);
    const first = patternReadingSpread(contents, "basic", "sample");
    expect(first?.facing?.summary.id).toBe("iron");
    expect(first?.nextSpread?.summary.id).toBe("early-tables-and-numbers");
    expect(first?.previous).toBeUndefined();

    const month = patternReadingSpread(contents, "month", "iron");
    expect(month?.facing?.summary).toMatchObject({ id: "paid", locked: true });

    const week = patternReadingSpread({ ...contents, site: "public-service" }, "week", "sample");
    expect(week?.facing?.summary.id).toBe("paid");
    expect(week?.nextSpread).toBeUndefined();

    const end = patternReadingSpread(contents, "basic", "marked");
    expect(end?.facing).toBeUndefined();
    expect(end?.previousSpread?.summary.id).toBe("early-tables-and-numbers");
  });
});

describe("pattern book purchase access", () => {
  beforeEach(() => vi.resetAllMocks());

  it("uses the signed-in account's entitlement for this book", async () => {
    vi.mocked(getPcViewer).mockResolvedValueOnce(null).mockResolvedValue({
      id: "viewer", label: "테스트", sessionId: "test-session", beta: false,
    });
    vi.mocked(hasPcPro).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(patternBookAccess(book.offerIds)).resolves.toBe("login");
    expect(hasPcPro).not.toHaveBeenCalled();
    await expect(patternBookAccess(book.offerIds)).resolves.toBe("connect");
    await expect(patternBookAccess(book.offerIds)).resolves.toBe("granted");
    expect(hasPcPro).toHaveBeenLastCalledWith("viewer", "history-history", false);
  });

  it("fails closed when an entitlement lookup fails", async () => {
    vi.mocked(getPcViewer).mockResolvedValue({ id: "viewer", label: "테스트", sessionId: "test-session", beta: false });
    vi.mocked(hasPcPro).mockRejectedValue(new Error("lookup unavailable"));
    await expect(patternBookAccess(book.offerIds)).resolves.toBe("unavailable");
  });
});
