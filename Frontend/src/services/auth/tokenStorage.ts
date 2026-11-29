/**
 * JWT storage.
 *
 * Threat model note: the backend returns the token in the response body, so it
 * must live somewhere JavaScript can read it. Web Storage is NOT protected from
 * XSS — any injected script could read it. Mitigations in this app: React's
 * default escaping (no dangerouslySetInnerHTML anywhere), a strict CSP in the
 * Nginx config, and a short (1h) token lifetime set by the auth service.
 * The recommended production fix is for auth-service to set an HttpOnly,
 * Secure, SameSite cookie instead — see README "Backend enhancements".
 *
 * "Keep me signed in" → localStorage (survives browser restarts, until the
 * token expires). Otherwise → sessionStorage (cleared when the tab closes).
 */
const KEY = "eduassess.token";

export const tokenStorage = {
  get(): string | null {
    try {
      return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token: string, persist: boolean) {
    try {
      this.clear();
      (persist ? localStorage : sessionStorage).setItem(KEY, token);
    } catch {
      /* storage unavailable (private mode quota etc.) — session still works in memory */
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(KEY);
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
