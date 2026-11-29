import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { queryKeys } from "@/lib/queryClient";
import { examService } from "@/services/exams/examService";
import { questionService } from "@/services/questions/questionService";
import { submissionService } from "@/services/submissions/submissionService";
import { evaluationService, toEvaluationState } from "@/services/evaluations/evaluationService";
import type { EvaluationDto, ExamDto, ExamPayload, QuestionPayload, SubmissionPayload } from "@/types/api";
import type { EvaluationState } from "@/types/domain";

/** Question sets change rarely, and many candidates load the same exam at once. */
const QUESTION_STALE_MS = 5 * 60_000;

/* ------------------------------- Exams ---------------------------------- */

export function useExams() {
  return useQuery({
    queryKey: queryKeys.exams,
    queryFn: ({ signal }) => examService.list(signal),
    select: (exams) => [...(exams ?? [])].sort((a, b) => b.examId - a.examId),
  });
}

export function useExam(id: number | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.exam(id ?? -1),
    queryFn: ({ signal }) => examService.get(id!, signal),
    enabled: id != null && Number.isFinite(id),
    // Seed from the list cache so navigating from a table never refetches the same exam.
    initialData: () => qc.getQueryData<ExamDto[]>(queryKeys.exams)?.find((e) => e.examId === id),
    initialDataUpdatedAt: () => qc.getQueryState(queryKeys.exams)?.dataUpdatedAt,
  });
}

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ExamPayload) => examService.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.exams }),
  });
}

export function useUpdateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ExamPayload }) => examService.update(id, body),
    onSuccess: (exam) => {
      qc.setQueryData(queryKeys.exam(exam.examId), exam);
      return qc.invalidateQueries({ queryKey: queryKeys.exams });
    },
  });
}

export function useDeleteExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => examService.remove(id),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: queryKeys.exam(id) });
      return qc.invalidateQueries({ queryKey: queryKeys.exams });
    },
  });
}

export function useGatewayInstance() {
  return useQuery({
    queryKey: queryKeys.gatewayInstance,
    queryFn: () => examService.instance(),
    staleTime: 60_000,
    retry: false,
  });
}

/* ------------------------------ Questions ------------------------------- */

export function useAdminQuestions(examId: number | null) {
  return useQuery({
    queryKey: queryKeys.adminQuestions(examId ?? -1),
    queryFn: ({ signal }) => questionService.listForAdmin(examId!, signal),
    enabled: examId != null,
    staleTime: QUESTION_STALE_MS,
  });
}

export function useCandidateQuestions(examId: number | null) {
  return useQuery({
    queryKey: queryKeys.candidateQuestions(examId ?? -1),
    queryFn: ({ signal }) => questionService.listForCandidate(examId!, signal),
    enabled: examId != null,
    staleTime: QUESTION_STALE_MS,
  });
}

export function useCreateQuestion(examId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: QuestionPayload) => questionService.create(examId, body),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.adminQuestions(examId) }),
        qc.invalidateQueries({ queryKey: queryKeys.candidateQuestions(examId) }),
      ]),
  });
}

export interface QuestionStats {
  count: number | null;
  /** Sum of question marks — lets admins see when it doesn't match Exam.totalMarks. */
  marks: number | null;
  isLoading: boolean;
  isError: boolean;
}

/**
 * BACKEND GAP: there is no question-count field or endpoint, so counting
 * requires one GET per exam. Results share the cache with the full question
 * queries (same key), so opening an exam afterwards costs nothing.
 * `mode` keeps candidate sessions on the sanitised (no correctAnswer) cache.
 */
export function useQuestionStats(examIds: number[], mode: "admin" | "candidate") {
  const results = useQueries({
    queries: examIds.map((id) =>
      mode === "admin"
        ? { queryKey: queryKeys.adminQuestions(id), queryFn: ({ signal }: { signal: AbortSignal }) => questionService.listForAdmin(id, signal), staleTime: QUESTION_STALE_MS }
        : { queryKey: queryKeys.candidateQuestions(id), queryFn: ({ signal }: { signal: AbortSignal }) => questionService.listForCandidate(id, signal), staleTime: QUESTION_STALE_MS },
    ),
  });

  return useMemo(() => {
    const map = new Map<number, QuestionStats>();
    examIds.forEach((id, i) => {
      const r = results[i];
      const list = r?.data as { marks: number | null }[] | undefined;
      map.set(id, {
        count: list ? list.length : null,
        marks: list ? list.reduce((sum, q) => sum + (q.marks ?? 0), 0) : null,
        isLoading: !!r?.isLoading,
        isError: !!r?.isError,
      });
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examIds.join(","), results.map((r) => r.dataUpdatedAt + ":" + r.status).join(",")]);
}

/* ----------------------------- Submissions ------------------------------ */

export function useSubmissions(enabled = true) {
  return useQuery({
    queryKey: queryKeys.submissions,
    queryFn: ({ signal }) => submissionService.list(signal),
    enabled,
    select: (list) => [...(list ?? [])].sort((a, b) => b.submissionId - a.submissionId),
  });
}

export function useSubmission(id: number | null) {
  return useQuery({
    queryKey: queryKeys.submission(id ?? -1),
    queryFn: ({ signal }) => submissionService.get(id!, signal),
    enabled: id != null,
  });
}

export function useStudentSubmissions(studentId: number | null) {
  return useQuery({
    queryKey: queryKeys.studentSubmissions(studentId ?? -1),
    queryFn: ({ signal }) => submissionService.listByStudent(studentId!, signal),
    enabled: studentId != null,
    select: (list) => [...(list ?? [])].sort((a, b) => b.submissionId - a.submissionId),
  });
}

export function useSubmitExam(studentId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmissionPayload) => submissionService.create(body),
    retry: false,
    onSuccess: () => {
      if (studentId != null) qc.invalidateQueries({ queryKey: queryKeys.studentSubmissions(studentId) });
      qc.invalidateQueries({ queryKey: queryKeys.submissions });
    },
  });
}

/* ----------------------------- Evaluations ------------------------------ */

export function useEvaluations(enabled = true) {
  return useQuery({
    queryKey: queryKeys.evaluations,
    queryFn: ({ signal }) => evaluationService.list(signal),
    enabled,
    select: (list) => [...(list ?? [])].sort((a, b) => b.evaluationId - a.evaluationId),
  });
}

export function useEvaluation(id: number | null) {
  return useQuery({
    queryKey: queryKeys.evaluation(id ?? -1),
    queryFn: ({ signal }) => evaluationService.get(id!, signal),
    enabled: id != null,
  });
}

/** Index of evaluations by submissionId, built from the admin list endpoint (one request, not N). */
export function useEvaluationIndex(enabled = true) {
  const query = useEvaluations(enabled);
  const index = useMemo(() => {
    const map = new Map<number, EvaluationDto>();
    for (const e of query.data ?? []) if (e.submissionId != null) map.set(e.submissionId, e);
    return map;
  }, [query.data]);
  return { ...query, index };
}

export function evaluationStateFrom(
  index: Map<number, EvaluationDto>,
  submissionId: number,
  status: { isLoading: boolean; isError: boolean; errorMessage?: string },
): EvaluationState {
  if (status.isLoading) return { kind: "loading" };
  if (status.isError) return { kind: "error", message: status.errorMessage ?? "Evaluation service unavailable" };
  return toEvaluationState(index.get(submissionId));
}

/**
 * Per-submission evaluation lookups (student view): uses
 * GET /api/evaluations/submission/{id} so a candidate only requests
 * their own records.
 */
export function useEvaluationsForSubmissions(submissionIds: number[]) {
  const results = useQueries({
    queries: submissionIds.map((id) => ({
      queryKey: queryKeys.evaluationForSubmission(id),
      queryFn: ({ signal }: { signal: AbortSignal }) => evaluationService.forSubmission(id, signal),
      staleTime: 60_000,
    })),
  });
  return useMemo(() => {
    const map = new Map<number, EvaluationState>();
    submissionIds.forEach((id, i) => {
      const r = results[i];
      if (!r || r.isLoading) map.set(id, { kind: "loading" });
      else if (r.isError) map.set(id, { kind: "error", message: (r.error as Error)?.message ?? "Unavailable" });
      else map.set(id, toEvaluationState(r.data));
    });
    return { map, isLoading: results.some((r) => r.isLoading), refetchAll: () => results.forEach((r) => r.refetch()) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submissionIds.join(","), results.map((r) => r.dataUpdatedAt + ":" + r.status).join(",")]);
}

export function useExamSubmissions(examId: number | null) {
  return useQuery({
    queryKey: queryKeys.examSubmissions(examId ?? -1),
    queryFn: ({ signal }) => submissionService.listByExam(examId!, signal),
    enabled: examId != null,
    select: (list) => [...(list ?? [])].sort((a, b) => b.submissionId - a.submissionId),
  });
}
