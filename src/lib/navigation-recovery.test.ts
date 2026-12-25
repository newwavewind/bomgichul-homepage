import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveNavigationReload, stylesheetRecoveryScript } from "./navigation-recovery";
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

  function runRecovery(links: object[] = []) {
    const sessionStorage = session();
    const reload = vi.fn();
    const on: Record<string, (event: object) => void> = {};
    new Function("addEventListener", "document", "location", "sessionStorage", "navigator", stylesheetRecoveryScript)(
      (type: string, listener: (event: object) => void) => { on[type] = listener; },
      { querySelectorAll: () => links }, { reload }, sessionStorage, { onLine: true },
    );
    return { on, reload };
  }
  const sheet = { tagName: "LINK", rel: "stylesheet", href: "https://www.bomgichul.com/_next/static/css/old.css", sheet: null };

  it("reloads once when a stylesheet of a previous release is gone", () => {
    const { on, reload } = runRecovery([sheet]);
    on.error({ target: sheet });
    on.error({ target: sheet });
    on.load({});
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("finds a stylesheet that failed before the listener and ignores other failures", () => {
    const missed = runRecovery([sheet]);
    missed.on.load({});
    expect(missed.reload).toHaveBeenCalledTimes(1);
    const fine = runRecovery([{ ...sheet, sheet: {} }]);
    fine.on.error({ target: { tagName: "IMG" } });
    fine.on.error({ target: { ...sheet, href: "https://example.com/x.css" } });
    fine.on.load({});
    expect(fine.reload).not.toHaveBeenCalled();
  });

  it("recovers on iOS Safari pageshow bfcache restore and when a broken stylesheet has zero rules", () => {
    const emptySheet = { ...sheet, sheet: { cssRules: [] } };
    const bfcache = runRecovery([emptySheet]);
    bfcache.on.pageshow({ persisted: false });
    expect(bfcache.reload).not.toHaveBeenCalled();
    bfcache.on.pageshow({ persisted: true });
    expect(bfcache.reload).toHaveBeenCalledTimes(1);

    const healthy = runRecovery([{ ...sheet, sheet: { cssRules: [{ cssText: "body{}" }] } }]);
    healthy.on.pageshow({ persisted: true });
    healthy.on.load({});
    expect(healthy.reload).not.toHaveBeenCalled();
  });

  it("checks on DOMContentLoaded and bypasses Safari HTML cache via fetch reload when href is available", async () => {
    const sessionStorage = session();
    const reload = vi.fn();
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const on: Record<string, (event: object) => void> = {};
    new Function("addEventListener", "document", "location", "sessionStorage", "navigator", stylesheetRecoveryScript)(
      (type: string, listener: (event: object) => void) => { on[type] = listener; },
      { querySelectorAll: () => [sheet] },
      { href: "https://www.bomgichul.com/history", reload },
      sessionStorage,
      { onLine: true },
    );
    on.DOMContentLoaded({});
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledWith("https://www.bomgichul.com/history", {
      cache: "reload",
      credentials: "same-origin",
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
