import { del, get, post, put } from "@/services/api/client";
import type { ExamDto, ExamPayload } from "@/types/api";

// exam-service ExamController (@RequestMapping("/exams")), via gateway /api/exams/**
export const examService = {
  list: (signal?: AbortSignal) => get<ExamDto[]>("/api/exams", { signal }),
  get: (id: number, signal?: AbortSignal) => get<ExamDto>(`/api/exams/${id}`, { signal }),
  create: (body: ExamPayload) => post<ExamDto>("/api/exams", body),
  update: (id: number, body: ExamPayload) => put<ExamDto>(`/api/exams/${id}`, body),
  /** Returns the plain-text body "Exam deleted successfully". Questions are NOT cascaded by the backend. */
  remove: (id: number) => del<string>(`/api/exams/${id}`),
  /** Diagnostic: which exam-service instance served the request (load-balancing demo). */
  instance: () => get<string>("/api/exams/instance", { responseType: "text" }),
};
