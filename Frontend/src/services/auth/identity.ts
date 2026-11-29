import type { JwtPayload } from "./jwt";

/**
 * BACKEND GAP — candidate identity.
 *
 * Submission.studentId is a Long, but auth-service issues tokens with only
 * `sub` (username) and `role`; there is no user table or numeric user ID.
 *
 * Interim strategy (documented in README):
 *   1. If the token ever carries a numeric `studentId` or `uid` claim, use it.
 *   2. Otherwise derive a stable 6-digit ID from the username with FNV-1a.
 *      The same username always maps to the same ID across devices, so
 *      GET /api/submissions/student/{id} returns that user's history.
 *
 * This is NOT an authorization boundary: the submission service does not check
 * that the studentId in the body matches the caller. That needs a backend fix.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function deriveStudentId(username: string): number {
  return 100000 + (fnv1a32(username.trim().toLowerCase()) % 900000);
}

export function resolveStudentId(payload: JwtPayload): number | null {
  for (const claim of ["studentId", "uid", "userId"]) {
    const v = payload[claim];
    if (typeof v === "number" && Number.isSafeInteger(v) && v > 0) return v;
    if (typeof v === "string" && /^\d+$/.test(v)) return Number(v);
  }
  return payload.sub ? deriveStudentId(payload.sub) : null;
}
