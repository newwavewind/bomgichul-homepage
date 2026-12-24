import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveNavigationReload } from "./navigation-recovery";
import { visitSessionId } from "./visit-session";

function session() {
  const entries = new Map<string, string>();
  const sessionStorage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  };
  vi.stubGlobal("window", { sessionStorage });
  vi.stubGlobal("navigator", { onLine: true });
  return sessionStorage;
}

const chunkError = new Error("Loading chunk 816 failed");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("page navigation", () => {
  it("reuses the visit ID across navigations", () => {
    session();
    const id = visitSessionId();
    expect(id).toBeTruthy();
    expect(visitSessionId()).toBe(id);
  });

  it("can navigate when the storage getter is blocked", () => {
    session();
    vi.stubGlobal("window", {
      get sessionStorage() { throw new DOMException("Blocked", "SecurityError"); },
    });
    expect(visitSessionId()).toBeNull();
    expect(reserveNavigationReload(chunkError)).toBe(false);
  });

  it("does not count a new visit or reload on every page when storage is full", () => {
    const storage = session();
    storage.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
    expect(visitSessionId()).toBeNull();
    expect(reserveNavigationReload(chunkError)).toBe(false);
  });

  it("does not loop on repeated asset errors or reload for application errors", () => {
    session();
    vi.useFakeTimers();
    expect(reserveNavigationReload(new Error("Cannot read properties of null"))).toBe(false);
    expect(reserveNavigationReload(new Error("Importing a module script failed."))).toBe(true);
    expect(reserveNavigationReload(chunkError)).toBe(false);
    vi.advanceTimersByTime(61_000);
    expect(reserveNavigationReload(chunkError)).toBe(true);
  });

  it("does not request a reload offline", () => {
    session();
    vi.stubGlobal("navigator", { onLine: false });
    expect(reserveNavigationReload(chunkError)).toBe(false);
  });
});
