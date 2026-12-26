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

  it("recovers on iOS Safari pageshow restore and when a broken stylesheet has zero rules", () => {
    const emptySheet = { ...sheet, sheet: { cssRules: [] } };
    const bfcache = runRecovery([emptySheet]);
    bfcache.on.pageshow({ persisted: true });
    expect(bfcache.reload).toHaveBeenCalledTimes(1);

    const healthy = runRecovery([{ ...sheet, sheet: { cssRules: [{ cssText: "body{}" }] } }]);
    healthy.on.pageshow({ persisted: true });
    healthy.on.load({});
    expect(healthy.reload).not.toHaveBeenCalled();
  });

  it("heals missing globals.css in-place by fetching fresh HTML and injecting live CSS links", async () => {
    vi.useFakeTimers();
    const sessionStorage = session();
    const reload = vi.fn();
    const appended: Array<{ rel?: string; href?: string; attrs: Record<string, string> }> = [];
    const removed: object[] = [];
    const brokenLink = {
      ...sheet,
      parentNode: { removeChild: (n: object) => removed.push(n) },
    };
    const healthyWebStudy = {
      tagName: "LINK",
      rel: "stylesheet",
      href: "https://www.bomgichul.com/_next/static/css/webstudy.css?dpl=bom-old",
      sheet: { cssRules: [{ cssText: ".x{}" }] },
    };
    let pageMaxWidth = "";
    vi.stubGlobal("getComputedStyle", () => ({
      getPropertyValue: (name: string) => (name === "--page-max-width" ? pageMaxWidth : ""),
    }));
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        text: () =>
          Promise.resolve(
            '<link rel="stylesheet" href="/_next/static/css/newglobals.css?dpl=bom-new"/>' +
              '<link rel="stylesheet" href="/_next/static/css/webstudy.css?dpl=bom-new"/>',
          ),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const on: Record<string, (event: object) => void> = {};
    const docListeners: Record<string, (event: object) => void> = {};
    const links: object[] = [brokenLink, healthyWebStudy];
    new Function("addEventListener", "document", "location", "sessionStorage", "navigator", stylesheetRecoveryScript)(
      (type: string, listener: (event: object) => void) => { on[type] = listener; },
      {
        readyState: "complete",
        visibilityState: "visible",
        documentElement: {},
        head: {
          appendChild: (node: { rel?: string; href?: string; attrs: Record<string, string> }) => {
            appended.push(node);
            pageMaxWidth = "1200px";
          },
        },
        createElement: () => ({
          attrs: {} as Record<string, string>,
          setAttribute(k: string, v: string) { this.attrs[k] = v; },
        }),
        querySelectorAll: () => links.filter((l) => !removed.includes(l)),
        addEventListener: (type: string, fn: (event: object) => void) => { docListeners[type] = fn; },
      },
      { href: "https://www.bomgichul.com/history/exam/simhwa/2026/80/1", reload },
      sessionStorage,
      { onLine: true },
    );
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe("https://www.bomgichul.com/history/exam/simhwa/2026/80/1");
    expect(removed).toContain(brokenLink);
    expect(appended.some((l) => l.href?.includes("/_next/static/css/newglobals.css?dpl=bom-new&_cssr="))).toBe(true);
    expect(appended.some((l) => l.href?.includes("webstudy.css"))).toBe(false);
    // Because in-place healing restored --page-max-width, hard reload is NOT needed!
    vi.advanceTimersByTime(4000);
    expect(reload).not.toHaveBeenCalled();
    // Subsequent visibilitychange sees healthy CSS and does not refetch!
    docListeners.visibilitychange({});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
