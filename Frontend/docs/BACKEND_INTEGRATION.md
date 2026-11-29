# EduAssess Global: backend integration audit

This document records what the frontend found in the Spring Boot repository, how each endpoint is used, and what the backend would need for the remaining features. Everything here comes from reading the actual controllers, entities, services and `SecurityConfig` classes in `sdp_project/`.

## 1. Topology

| Service | Port | Gateway route (StripPrefix=1) | Notes |
|---|---:|---|---|
| API Gateway (`spring-cloud-starter-gateway-server-webmvc`) | 8000 | `/api/**` | `CorsConfig`: all origins (`setAllowedOriginPatterns("*")`), credentials allowed |
| Eureka | 8761 | — | |
| auth-service | 8001 | `/api/auth/**` → `/auth/**` | |
| exam-service | 8002 | `/api/exams/**` → `/exams/**` | Questions are also under `/exams/{id}/questions` |
| submission-service | 8003 | `/api/submissions/**` → `/submissions/**` | Calls evaluation-service through Feign |
| evaluation-service | 8004 | `/api/evaluations/**` → `/evaluations/**` | |

The frontend talks only to the gateway, through one Axios client (`src/services/api/client.ts`).

## 2. Endpoint map (as implemented)

| Method & path (via gateway) | Controller | Role required (SecurityConfig) | Request | Response | Used by |
|---|---|---|---|---|---|
| `POST /api/auth/login` | `AuthController.login` | public | `{username, password}` | `200 {token}` / `401` with empty body | Login |
| `GET /api/exams` | `ExamController.getAllExams` | STUDENT, ADMIN | — | `Exam[]` | Admin + student |
| `POST /api/exams` | `createExam` | ADMIN | `{title, duration, totalMarks}` | `Exam` | Create exam |
| `GET /api/exams/{id}` | `getExam` | STUDENT, ADMIN | — | `Exam`; **missing → 500** | Exam detail, instructions, attempt |
| `PUT /api/exams/{id}` | `updateExam` | ADMIN | `{title, duration, totalMarks}` | `Exam`; missing → 500 | Edit exam |
| `DELETE /api/exams/{id}` | `deleteExam` | ADMIN | — | `text/plain` "Exam deleted successfully" | Delete exam |
| `GET /api/exams/instance` | `getInstance` | STUDENT, ADMIN | — | `text/plain` | Admin dashboard footer (load-balancing check) |
| `GET /api/exams/{examId}/questions` | `QuestionController.getQuestions` | STUDENT, ADMIN | — | `Question[]` **including `correctAnswer`** | Admin bank; candidate (sanitised) |
| `POST /api/exams/{examId}/questions` | `addQuestion` | ADMIN | `Question` body (examId taken from path) | `Question` | Question editor |
| `POST /api/submissions` | `SubmissionController.createSubmission` | STUDENT | `{examId, studentId, answers}` | `Submission` | Submit exam |
| `GET /api/submissions` | `getAllSubmissions` | STUDENT, ADMIN | — | `Submission[]` | Admin |
| `GET /api/submissions/{id}` | `getSubmission` | STUDENT, ADMIN | — | `Submission`; missing → 500 | Admin submission detail |
| `GET /api/submissions/exam/{examId}` | `getByExam` | STUDENT, ADMIN | — | `Submission[]` | Admin exam detail / filter |
| `GET /api/submissions/student/{studentId}` | `getByStudent` | STUDENT, ADMIN | — | `Submission[]` | Student history, results, reconciliation |
| `GET /api/evaluations` | `EvaluationController.getAllEvaluations` | STUDENT, ADMIN | — | `Evaluation[]` | Admin |
| `GET /api/evaluations/{id}` | `getEvaluation` | STUDENT, ADMIN | — | `Evaluation`; missing → 500 | Admin evaluation dialog |
| `GET /api/evaluations/submission/{submissionId}` | `getBySubmission` | STUDENT, ADMIN | — | `Evaluation`; missing → 500 | Results, submission detail |
| `POST /api/evaluations` | `evaluate` | **public** (`permitAll`) | `{submissionId, score}` | `Evaluation` | **Not used by the UI** (service-to-service only) |

### Data shapes
TypeScript mirrors live in `src/types/api.ts`. `Submission.submittedAt` is a `LocalDateTime` with no timezone (e.g. `2026-11-28T18:22:05.123456`), and the UI labels it as recorded server time.

### Answers serialisation
`Submission.answers` is a `TEXT` column that the backend stores without parsing. The frontend writes:

```json
{"v":1,"answers":{"11":"B","12":"C"}}
```

Keys are question IDs and values are `A`–`D`. Unanswered questions are left out. See `src/utils/answers.ts`.

## 3. Findings that affect the frontend

| # | Finding | Where | Impact | What the UI does |
|---|---|---|---|---|
| F1 | **Scores are hard-coded.** `SubmissionService` always sends `score = 85` to evaluation-service | `submission-service/.../SubmissionService.java` | Every result is 85 / PASS whatever the answers | Shows the real API value and labels it as placeholder scoring. The admin "Answer review" computes a tally in the browser against the question bank, clearly marked unofficial |
| F2 | **Correct answers are exposed to students.** `GET /exams/{id}/questions` returns `correctAnswer` to any authenticated role | `QuestionController`, `Question` entity | A candidate can read answers in DevTools | The candidate service strips the field before it reaches the cache or component state (tested). **This can't fix the leak, so the backend must** (see E1) |
| F3 | **No numeric user ID.** The JWT has only `sub` and `role`, but `Submission.studentId` is a `Long` | `JwtService`, `Submission` | No authoritative candidate ID | Stable 6-digit ID derived from the username (FNV-1a). Uses a `studentId`/`uid` claim if one is ever added (`src/services/auth/identity.ts`) |
| F4 | **Submissions aren't tied to the caller.** The service trusts `studentId` from the body, and any STUDENT can read every submission and evaluation | `SubmissionController`, `SecurityConfig` | Impersonation and data exposure | Students only ever query their own `/student/{id}` and `/evaluations/submission/{id}`. Real enforcement needs E3 |
| F5 | **Missing records return 500, not 404.** Services throw `RuntimeException` | All `*Service.getById` | Clients can't tell "not found" from a crash | A 500 on a single-record GET is shown as "not found / pending", with the reason given in the UI |
| F6 | **Submission isn't atomic.** The row is saved, then the Feign call runs. If Feign fails the API returns 5xx after saving | `SubmissionService.createSubmission` | A naive retry creates duplicates | No automatic retry. The UI enters an "uncertain" state and reconciles by comparing `GET /submissions/student/{id}` with the submission IDs known when the attempt started |
| F7 | **`POST /evaluations` is `permitAll`** (comment says "Only Admin") | `evaluation-service SecurityConfig` | Anyone can forge evaluations | Not exposed in the UI. Flagged for a backend fix |
| F8 | **No exam session or deadline API** | — | Time limits can't be enforced server-side | Drift-free countdown in the browser plus local persistence. The UI says clearly that the timer can't enforce deadlines |
| F9 | **No question update or delete; deleting an exam doesn't cascade** | `QuestionController`, `ExamService.deleteExam` | Orphaned questions and submissions | The UI offers create and list only, and the delete dialog warns about orphans |
| F10 | **Several submissions per exam per student are allowed** | `SubmissionService` | Retakes aren't controlled | Client-side lock against double clicks. The instructions page warns when a previous submission exists |
| F11 | Hard-coded credentials and JWT secret in source (`AuthController`, `JwtConfig`, each `SecurityConfig`) | backend | Security | The frontend contains no credentials or secrets |
| F12 | `GET /exams/{id}/questions` has no count/summary variant | exam-service | N requests to show question counts | Counts use cached per-exam queries (5 min stale time), shared with the question pages |

## 4. Backend enhancements (in priority order)

| ID | Change | Unlocks |
|---|---|---|
| E1 | Candidate-safe question endpoint (e.g. `GET /exams/{id}/paper`) that leaves out `correctAnswer`; restrict the full list to ADMIN | Fixes F2 |
| E2 | Grade in evaluation-service: parse `answers` (v1 format above), compare with `correctAnswer`, sum `marks`; store `maxScore` and `percentage` | Real scores, percentages, question-level feedback |
| E3 | Put a numeric `userId` claim in the JWT; in submission-service derive `studentId` from the token, not the body; let STUDENT read only their own records | Fixes F3/F4 |
| E4 | `@ControllerAdvice` that maps not-found to 404 and validation to 400 with `{code, message}` | Precise error states |
| E5 | Server-authoritative sessions: `POST /exams/{id}/sessions` → `{sessionId, startedAt, deadlineAt}`; reject submissions after the deadline (plus a grace period) | Enforced timing, accurate auto-submit |
| E6 | Idempotent submissions: accept an `Idempotency-Key` header (the client can send the session ID); make save+evaluate transactional or asynchronous through Kafka (already a dependency) | No duplicates, safe retries |
| E7 | Auto-save: `PUT /sessions/{id}/answers` (debounced from the client) | Cross-device resume, server-side recovery |
| E8 | `PUT`/`DELETE /exams/{examId}/questions/{id}`; cascade or soft-delete on exam delete | Full question-bank management |
| E9 | `POST /evaluations` restricted to service-to-service (mTLS or a client-credentials token) | Fixes F7 |
| E10 | HttpOnly, Secure, SameSite=Strict cookie for the JWT (plus a CSRF token), and `/auth/refresh` | Takes tokens out of JavaScript's reach |
| E11 | Paging and sorting params (`?page=&size=&sort=`) on list endpoints, and `GET /exams/summary` with question counts | Scales admin tables past client-side paging |

## 5. Future features: APIs needed

| Feature | Required API |
|---|---|
| Institutional accounts / student registration | `users` service: `POST /auth/register`, `GET/POST /institutions`, `GET/POST /users`, role management |
| Password recovery | `POST /auth/password/forgot`, `POST /auth/password/reset` |
| Exam scheduling | `Exam.opensAt`, `Exam.closesAt`, `Exam.status`; server-side availability checks |
| Question randomisation | Server returns a per-session question order (with E5) |
| Sections | `Section` entity; `GET /exams/{id}/sections` |
| Negative marking | `Question.negativeMarks`; grader support (E2) |
| Question-level analytics | `GET /analytics/exams/{id}/questions` (difficulty, discrimination) |
| Proctoring | Session events: `POST /sessions/{id}/events` (focus loss, webcam hooks) |
| Audit logs | `GET /audit?entity=&actor=`; append-only store |
| Real-time monitoring / concurrent candidates | WebSocket or SSE: `GET /monitoring/stream` (active sessions, submissions/min) |
| Email notifications | Notification service consuming submission and evaluation events (Kafka) |
| CSV / PDF exports | `GET /exports/results?examId=&format=csv|pdf` (server-side for large data) |

The frontend is laid out so each of these slots in as a new `services/*` module plus a page, without touching the existing flows.
