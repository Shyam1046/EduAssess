export interface JwtPayload {
  sub?: string;
  role?: string;
  exp?: number;
  iat?: number;
  [claim: string]: unknown;
}

function base64UrlDecode(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Decodes (does NOT verify) a JWT payload. Signature verification happens in
 * every resource service; the client only reads claims for UI routing.
 */
export function decodeJwt(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    return payload && typeof payload === "object" ? (payload as JwtPayload) : null;
  } catch {
    return null;
  }
}

/** Seconds of tolerance for clock skew between browser and auth-service. */
const SKEW_MS = 10_000;

export function isExpired(payload: JwtPayload, now = Date.now()): boolean {
  if (typeof payload.exp !== "number") return true;
  return payload.exp * 1000 - SKEW_MS <= now;
}
