import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/services/api/errors";

/**
 * Retry policy: only transient failures (network/timeout/5xx-gateway) are
 * retried, at most twice, with backoff. 4xx and app 500s are not retried.
 * Mutations are never retried automatically — especially submissions.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && ["network", "timeout"].includes(error.kind)) return failureCount < 2;
          return false;
        },
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000) + Math.random() * 400,
      },
      mutations: { retry: false },
    },
  });
}

export const queryKeys = {
  exams: ["exams"] as const,
  exam: (id: number) => ["exams", id] as const,
  adminQuestions: (examId: number) => ["questions", "admin", examId] as const,
  candidateQuestions: (examId: number) => ["questions", "candidate", examId] as const,
  submissions: ["submissions"] as const,
  submission: (id: number) => ["submissions", "detail", id] as const,
  studentSubmissions: (studentId: number) => ["submissions", "student", studentId] as const,
  examSubmissions: (examId: number) => ["submissions", "exam", examId] as const,
  evaluations: ["evaluations"] as const,
  evaluation: (id: number) => ["evaluations", "detail", id] as const,
  evaluationForSubmission: (submissionId: number) => ["evaluations", "submission", submissionId] as const,
  gatewayInstance: ["gateway", "instance"] as const,
};
