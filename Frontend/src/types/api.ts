/**
 * Wire types — mirror the Spring Boot JPA entities / DTOs exactly.
 * Source of truth: <service>/src/main/java/com/klu/sdp/model/*.java
 * Java Long/Integer may be null in JSON; LocalDateTime arrives as an
 * ISO-8601 string WITHOUT a timezone offset (e.g. "2026-11-28T18:22:05.123").
 */

/** exam-service: com.klu.sdp.model.Exam */
export interface ExamDto {
  examId: number;
  title: string | null;
  /** Minutes. Integer, nullable in the entity. */
  duration: number | null;
  totalMarks: number | null;
}

/** Body for POST /api/exams and PUT /api/exams/{id} (examId is ignored by the backend). */
export interface ExamPayload {
  title: string;
  duration: number;
  totalMarks: number;
}

/** exam-service: com.klu.sdp.model.Question — ADMIN USE ONLY (contains correctAnswer). */
export interface QuestionDto {
  questionId: number;
  examId: number | null;
  questionText: string | null;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  /** Free-form string in the backend. The frontend writes "A" | "B" | "C" | "D". */
  correctAnswer: string | null;
  marks: number | null;
}

/** Body for POST /api/exams/{examId}/questions (examId is overwritten from the path). */
export interface QuestionPayload {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: OptionKey;
  marks: number;
}

export type OptionKey = "A" | "B" | "C" | "D";
export const OPTION_KEYS: readonly OptionKey[] = ["A", "B", "C", "D"] as const;

/** submission-service: com.klu.sdp.model.Submission */
export interface SubmissionDto {
  submissionId: number;
  examId: number | null;
  studentId: number | null;
  /** TEXT column. Opaque to the backend; see utils/answers.ts for the format the frontend writes. */
  answers: string | null;
  /** LocalDateTime set server-side, no timezone. */
  submittedAt: string | null;
}

/** Body for POST /api/submissions. submissionId/submittedAt are assigned by the backend. */
export interface SubmissionPayload {
  examId: number;
  studentId: number;
  answers: string;
}

/** evaluation-service: com.klu.sdp.model.Evaluation */
export interface EvaluationDto {
  evaluationId: number;
  submissionId: number | null;
  score: number | null;
  /** "PASS" when score >= 40, otherwise "FAIL" (EvaluationService.evaluateSubmission). */
  resultStatus: "PASS" | "FAIL" | string | null;
}

/** auth-service: LoginRequest / RegisterRequest / LoginResponse */
export interface LoginRequest {
  username: string;
  password: string;
}
export interface RegisterRequest {
  username: string;
  password: string;
  fullName?: string;
  email?: string;
}
export interface LoginResponse {
  token: string;
}
