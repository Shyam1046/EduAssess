import type { OptionKey } from "./api";

/**
 * Candidate-facing question. Built from QuestionDto with correctAnswer
 * removed at the service boundary, so it never enters student state or cache.
 */
export interface CandidateQuestion {
  questionId: number;
  examId: number;
  text: string;
  options: { key: OptionKey; text: string }[];
  marks: number;
}

export type Role = "ADMIN" | "STUDENT";

export interface AuthUser {
  username: string;
  role: Role;
  /** Numeric candidate ID used for submissions (see services/auth/identity.ts). */
  studentId: number | null;
  /** Token expiry, epoch ms. */
  expiresAt: number;
}

/** Normalised evaluation state for a submission. */
export type EvaluationState =
  | { kind: "loading" }
  | { kind: "evaluated"; evaluationId: number; score: number | null; result: "PASS" | "FAIL" | "OTHER"; raw: string | null }
  | { kind: "pending" }
  | { kind: "error"; message: string };
