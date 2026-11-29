import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import { useExams, useQuestionStats, useStudentSubmissions } from "./queries";
import { attemptStorage } from "@/features/examination/attemptStorage";
import type { CandidateExamStatus } from "@/components/exams/CandidateExamCard";

/** Combines exams, question counts, server submissions and local attempts for the candidate views. */
export function useCandidateExams() {
  const { user } = useAuth();
  const studentId = user?.studentId ?? null;
  const exams = useExams();
  const submissions = useStudentSubmissions(studentId);
  const ids = useMemo(() => (exams.data ?? []).map((e) => e.examId), [exams.data]);
  const stats = useQuestionStats(ids, "candidate");
  const local = useMemo(() => (studentId != null ? attemptStorage.listForStudent(studentId) : []), [studentId, exams.dataUpdatedAt]);

  const statusOf = useMemo(() => {
    const localByExam = new Map(local.map((a) => [a.examId, a]));
    const subCount = new Map<number, number>();
    for (const s of submissions.data ?? []) if (s.examId != null) subCount.set(s.examId, (subCount.get(s.examId) ?? 0) + 1);
    return (examId: number): CandidateExamStatus => {
      const a = localByExam.get(examId);
      if (a) return { kind: "in-progress", answered: Object.keys(a.answers).length, total: a.questionIds.length };
      const n = subCount.get(examId);
      if (n) return { kind: "submitted", times: n };
      if (stats.get(examId)?.count === 0) return { kind: "not-ready" };
      return { kind: "not-attempted" };
    };
  }, [local, submissions.data, stats]);

  return { studentId, exams, submissions, stats, local, statusOf };
}
