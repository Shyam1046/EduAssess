declare global {
  interface Window {
    __EDUASSESS_CONFIG__?: { apiBaseUrl?: string };
  }
}

/**
 * API base URL resolution order:
 *   1. window.__EDUASSESS_CONFIG__.apiBaseUrl  (runtime, written by the container entrypoint)
 *   2. import.meta.env.VITE_API_BASE_URL        (build time, from .env)
 *   3. ""                                        (same origin — e.g. Nginx proxies /api to the gateway)
 */
export function resolveApiBaseUrl(): string {
  const runtime = typeof window !== "undefined" ? window.__EDUASSESS_CONFIG__?.apiBaseUrl : undefined;
  const value = (runtime && runtime.trim()) || import.meta.env.VITE_API_BASE_URL || "";
  return value.replace(/\/+$/, "");
}

export const env = {
  get apiBaseUrl() {
    return resolveApiBaseUrl();
  },
  isDev: import.meta.env.DEV,
};
