import { randomId } from "@/lib/random-id";

const SESSION_KEY = "bomgichul_visit_session";

// Accessing the storage property itself can throw in restricted WebViews.
// If the tab cannot persist an ID, skip analytics instead of counting every
// navigation as a new session or throwing from the root layout.
export function visitSessionId(): string | null {
  try {
    const storage = window.sessionStorage;
    const existing = storage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = randomId();
    storage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return null;
  }
}
