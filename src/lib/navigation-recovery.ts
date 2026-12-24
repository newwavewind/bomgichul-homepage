const LAST_RELOAD = "bomgichul:navigation-reload";
const RETRY_WINDOW_MS = 60_000;

// Only retry a failed code download, never an arbitrary runtime error,
// form submission or server action. Limit retries across routes as well.
export function reserveNavigationReload(error: Error): boolean {
  if (!/ChunkLoadError|Loading (?:CSS )?chunk .+ failed|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(
    error.name + " " + error.message,
  )) return false;
  if (!navigator.onLine) return false;
  try {
    const storage = window.sessionStorage;
    const last = Number(storage.getItem(LAST_RELOAD));
    const now = Date.now();
    if (last && now - last < RETRY_WINDOW_MS) return false;
    storage.setItem(LAST_RELOAD, String(now));
    return storage.getItem(LAST_RELOAD) === String(now);
  } catch {
    // Cannot guarantee the retry limit in this browser.
    return false;
  }
}
