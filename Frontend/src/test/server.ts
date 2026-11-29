/**
 * MSW handlers that mirror the real Spring services' contracts (verified
 * against the controllers/SecurityConfig in the backend repo): gateway /api
 * prefix, role checks, RuntimeException → 500, plain-text DELETE body,
 * evaluation created on submission.
 */
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { EvaluationDto, ExamDto, QuestionDto, SubmissionDto } from "@/types/api";

// Same-origin in tests (jsdom enforces CORS); mirrors the Nginx /api proxy deployment.
export const API = "*/api";

export interface Db {
  exams: ExamDto[];
  questions: QuestionDto[];
  submissions: SubmissionDto[];
  evaluations: EvaluationDto[];
  requests: { method: string; path: string; auth: string | null; body: unknown }[];
  failNextSubmissionAfterSave: boolean;
}

export const db: Db = { exams: [], questions: [], submissions: [], evaluations: [], requests: [], failNextSubmissionAfterSave: false };

export function resetDb() {
  db.exams = [
    { examId: 1, title: "Data Structures Mid-Term", duration: 30, totalMarks: 10 },
    { examId: 2, title: "Operating Systems Quiz", duration: 15, totalMarks: 5 },
  ];
  db.questions = [
    { questionId: 11, examId: 1, questionText: "Which structure is LIFO?", optionA: "Queue", optionB: "Stack", optionC: "Heap", optionD: "Graph", correctAnswer: "B", marks: 5 },
    { questionId: 12, examId: 1, questionText: "Worst-case quicksort complexity?", optionA: "O(n)", optionB: "O(log n)", optionC: "O(n²)", optionD: "O(1)", correctAnswer: "C", marks: 5 },
  ];
  db.submissions = [];
  db.evaluations = [];
  db.requests = [];
  db.failNextSubmissionAfterSave = false;
}
resetDb();

/** Unsigned test JWT — the client only decodes claims; services verify signatures. */
export function makeToken(sub: string, role: string, expInSeconds = 3600) {
  const enc = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  return `${enc({ alg: "HS256" })}.${enc({ sub, role, iat: now, exp: now + expInSeconds })}.sig`;
}

function roleOf(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  try {
    const payload = JSON.parse(atob(auth.slice(7).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp * 1000 < Date.now()) return null;
    return payload.role;
  } catch {
    return null;
  }
}

async function record(request: Request) {
  let body: unknown = null;
  try {
    body = await request.clone().json();
  } catch {
    /* no body */
  }
  db.requests.push({ method: request.method, path: new URL(request.url).pathname, auth: request.headers.get("authorization"), body });
}

const err500 = (path: string) => HttpResponse.json({ timestamp: new Date().toISOString(), status: 500, error: "Internal Server Error", path }, { status: 500 });
const unauthorized = () => new HttpResponse(null, { status: 401 });
const forbidden = () => new HttpResponse(null, { status: 403 });
const guard = (request: Request, roles: string[]) => {
  const role = roleOf(request);
  if (!role) return unauthorized();
  if (!roles.includes(role)) return forbidden();
  return null;
};

let seq = 100;

export const handlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    await record(request);
    const { username, password } = (await request.json()) as { username: string; password: string };
    if (username === "admin" && password === "admin123") return HttpResponse.json({ token: makeToken("admin", "ADMIN") });
    if (username === "student" && password === "student123") return HttpResponse.json({ token: makeToken("student", "STUDENT") });
    return new HttpResponse(null, { status: 401 });
  }),

  http.get(`${API}/exams/instance`, async ({ request }) => guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.text("Request handled by Exam Service instance on port: 8002")),
  http.get(`${API}/exams`, async ({ request }) => { await record(request); return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.exams); }),
  http.post(`${API}/exams`, async ({ request }) => {
    await record(request);
    const g = guard(request, ["ADMIN"]);
    if (g) return g;
    const b = (await request.json()) as ExamDto;
    const exam = { examId: ++seq, title: b.title, duration: b.duration, totalMarks: b.totalMarks };
    db.exams.push(exam);
    return HttpResponse.json(exam);
  }),
  http.get(`${API}/exams/:id`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN", "STUDENT"]);
    if (g) return g;
    const e = db.exams.find((x) => x.examId === Number(params.id));
    return e ? HttpResponse.json(e) : err500(`/exams/${params.id}`);
  }),
  http.put(`${API}/exams/:id`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN"]);
    if (g) return g;
    const e = db.exams.find((x) => x.examId === Number(params.id));
    if (!e) return err500(`/exams/${params.id}`);
    Object.assign(e, await request.json(), { examId: e.examId });
    return HttpResponse.json(e);
  }),
  http.delete(`${API}/exams/:id`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN"]);
    if (g) return g;
    db.exams = db.exams.filter((x) => x.examId !== Number(params.id));
    return HttpResponse.text("Exam deleted successfully");
  }),
  http.get(`${API}/exams/:id/questions`, async ({ request, params }) => {
    await record(request);
    return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.questions.filter((q) => q.examId === Number(params.id)));
  }),
  http.post(`${API}/exams/:id/questions`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN"]);
    if (g) return g;
    const q = { ...(await request.json() as QuestionDto), questionId: ++seq, examId: Number(params.id) };
    db.questions.push(q);
    return HttpResponse.json(q);
  }),

  http.post(`${API}/submissions`, async ({ request }) => {
    await record(request);
    const g = guard(request, ["STUDENT"]);
    if (g) return g;
    const b = (await request.json()) as SubmissionDto;
    const s: SubmissionDto = { submissionId: ++seq, examId: b.examId, studentId: b.studentId, answers: b.answers, submittedAt: "2026-11-28T18:22:05.123456" };
    db.submissions.push(s);
    if (db.failNextSubmissionAfterSave) {
      db.failNextSubmissionAfterSave = false;
      return err500("/submissions");
    }
    db.evaluations.push({ evaluationId: ++seq, submissionId: s.submissionId, score: 85, resultStatus: "PASS" });
    return HttpResponse.json(s);
  }),
  http.get(`${API}/submissions`, async ({ request }) => { await record(request); return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.submissions); }),
  http.get(`${API}/submissions/student/:sid`, async ({ request, params }) => { await record(request); return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.submissions.filter((s) => s.studentId === Number(params.sid))); }),
  http.get(`${API}/submissions/exam/:eid`, async ({ request, params }) => { await record(request); return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.submissions.filter((s) => s.examId === Number(params.eid))); }),
  http.get(`${API}/submissions/:id`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN", "STUDENT"]);
    if (g) return g;
    const s = db.submissions.find((x) => x.submissionId === Number(params.id));
    return s ? HttpResponse.json(s) : err500(`/submissions/${params.id}`);
  }),

  http.get(`${API}/evaluations`, async ({ request }) => { await record(request); return guard(request, ["ADMIN", "STUDENT"]) ?? HttpResponse.json(db.evaluations); }),
  http.get(`${API}/evaluations/submission/:sid`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN", "STUDENT"]);
    if (g) return g;
    const e = db.evaluations.find((x) => x.submissionId === Number(params.sid));
    return e ? HttpResponse.json(e) : err500(`/evaluations/submission/${params.sid}`);
  }),
  http.get(`${API}/evaluations/:id`, async ({ request, params }) => {
    await record(request);
    const g = guard(request, ["ADMIN", "STUDENT"]);
    if (g) return g;
    const e = db.evaluations.find((x) => x.evaluationId === Number(params.id));
    return e ? HttpResponse.json(e) : err500(`/evaluations/${params.id}`);
  }),
];

export const server = setupServer(...handlers);
