import { get, post } from "@/services/api/client";
import type { SubmissionDto, SubmissionPayload } from "@/types/api";

// submission-service SubmissionController (@RequestMapping("/submissions"))
export const submissionService = {
  list: (signal?: AbortSignal) => get<SubmissionDto[]>("/api/submissions", { signal }),
  get: (id: number, signal?: AbortSignal) => get<SubmissionDto>(`/api/submissions/${id}`, { signal }),
  listByExam: (examId: number, signal?: AbortSignal) => get<SubmissionDto[]>(`/api/submissions/exam/${examId}`, { signal }),
  listByStudent: (studentId: number, signal?: AbortSignal) => get<SubmissionDto[]>(`/api/submissions/student/${studentId}`, { signal }),
  /**
   * STUDENT role only (SecurityConfig). The service saves the submission first,
   * then calls evaluation-service via Feign. If that call fails the request
   * returns 5xx even though the submission row was already saved — so never
   * auto-retry; reconcile with listByStudent instead.
   */
  create: (body: SubmissionPayload) => post<SubmissionDto>("/api/submissions", body, { timeout: 30_000 }),
};
