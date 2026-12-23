/**
 * A random id for this tab session, kept in `sessionStorage` - never a cookie.
 *
 * It ties a visitor's events (pages and section dwells) together while they
 * browse, and is forgotten when the tab closes. Without storage (privacy
 * modes) each call still returns a usable id, just not a shared one.
 */
export function tabSessionId(): string {
  try {
    const existing = sessionStorage.getItem("lime:session");
    if (existing) return existing;
    const id = randomId();
    sessionStorage.setItem("lime:session", id);
    return id;
  } catch {
    return randomId();
  }
}

/** Lowercase letters, digits and dashes, like the validator in lib/analytics/visits expects. */
function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
