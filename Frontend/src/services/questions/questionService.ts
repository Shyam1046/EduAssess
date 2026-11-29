import { get, post } from "@/services/api/client";
import { OPTION_KEYS, type OptionKey, type QuestionDto, type QuestionPayload } from "@/types/api";
import type { CandidateQuestion } from "@/types/domain";

// exam-service QuestionController (@RequestMapping("/exams/{examId}/questions"))
// Only GET (list) and POST (create) exist. There is no update/delete endpoint.
export const questionService = {
  /** ADMIN ONLY — includes correctAnswer. */
  listForAdmin: (examId: number, signal?: AbortSignal) => get<QuestionDto[]>(`/api/exams/${examId}/questions`, { signal }),

  /**
   * Candidate view. SECURITY NOTE: the backend returns correctAnswer to any
   * authenticated user, so it is visible in the browser's network tab. We strip
   * it here, before it reaches React Query's cache or component state, but a
   * real fix needs a candidate-safe endpoint (see README).
   */
  listForCandidate: async (examId: number, signal?: AbortSignal): Promise<CandidateQuestion[]> => {
    const raw = await get<QuestionDto[]>(`/api/exams/${examId}/questions`, { signal });
    return (raw ?? []).map(toCandidateQuestion);
  },

  create: (examId: number, body: QuestionPayload) => post<QuestionDto>(`/api/exams/${examId}/questions`, body),
};

const optionField: Record<OptionKey, keyof QuestionDto> = { A: "optionA", B: "optionB", C: "optionC", D: "optionD" };

export function toCandidateQuestion(q: QuestionDto): CandidateQuestion {
  // Explicitly pick fields — never spread the DTO, so correctAnswer can't leak.
  return {
    questionId: q.questionId,
    examId: q.examId ?? 0,
    text: q.questionText ?? "",
    options: OPTION_KEYS.map((key) => ({ key, text: String(q[optionField[key]] ?? "") })),
    marks: q.marks ?? 0,
  };
}
