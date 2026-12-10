import { afterEach, describe, expect, it, vi } from "vitest";
import { randomId } from "./random-id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("randomId", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("randomUUID 가 있으면 그것을 쓴다", () => {
    expect(randomId()).toMatch(UUID);
  });

  it("http(보안 맥락 아님)처럼 randomUUID 가 없어도 UUID 꼴을 낸다", () => {
    vi.stubGlobal("crypto", { getRandomValues: (bytes: Uint8Array) => bytes.fill(7) });
    expect(randomId()).toMatch(UUID);
  });

  it("crypto 가 아예 없어도 깨지지 않는다", () => {
    vi.stubGlobal("crypto", undefined);
    const a = randomId();
    expect(a).toMatch(UUID);
    expect(randomId()).not.toBe(a);
  });
});
