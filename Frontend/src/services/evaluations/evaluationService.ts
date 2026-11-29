import { get } from "@/services/api/client";
import { ApiError } from "@/services/api/errors";
import type { EvaluationDto } from "@/types/api";
import type { EvaluationState } from "@/types/domain";

// evaluation-service EvaluationController (@RequestMapping("/evaluations")).
// POST /evaluations exists but is a service-to-service call from submission-service;
// it is intentionally NOT exposed in this UI.
export const evaluationService = {
  list: (signal?: AbortSignal) => get<EvaluationDto[]>("/api/evaluations", { signal }),
  get: (id: number, signal?: AbortSignal) => get<EvaluationDto>(`/api/evaluations/${id}`, { signal }),

  /**
   * The backend throws RuntimeException("Evaluation not found for submission"),
   * which Spring maps to HTTP 500 — there is no 404. A 404/500 here therefore
   * means "no evaluation record yet", which we surface as pending/unavailable.
   * Network failures and auth errors are still reported as errors.
   */
  forSubmission: async (submissionId: number, signal?: AbortSignal): Promise<EvaluationDto | null> => {
    try {
      return await get<EvaluationDto>(`/api/evaluations/submission/${submissionId}`, { signal });
    } catch (e) {
      if (e instanceof ApiError && (e.kind === "not_found" || e.kind === "server")) return null;
      throw e;
    }
  },
};

export function toEvaluationState(dto: EvaluationDto | null | undefined): EvaluationState {
  if (!dto) return { kind: "pending" };
  const raw = dto.resultStatus ?? null;
  const upper = raw?.toUpperCase();
  return {
    kind: "evaluated",
    evaluationId: dto.evaluationId,
    score: dto.score,
    result: upper === "PASS" ? "PASS" : upper === "FAIL" ? "FAIL" : "OTHER",
    raw,
  };
}
