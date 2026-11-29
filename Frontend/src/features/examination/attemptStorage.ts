import { OPTION_KEYS, type OptionKey } from "@/types/api";

/**
 * Locally persisted attempt state (localStorage, so it survives refreshes,
 * crashes and browser restarts on the same device).
 *
 * Contains NO correct answers — only what the candidate did.
 * The deadline is client-side only: see README "Exam timing" for why this
 * can't be enforced without a server-side session API.
 */
export interface AttemptState {
  v: 1;
  examId: number;
  studentId: number;
  examTitle: string;
  questionIds: number[];
  answers: Record<number, OptionKey>;
  visited: number[];
  marked: number[];
  currentIndex: number;
  /** Epoch ms. */
  startedAt: number;
  /** Epoch ms — startedAt + duration. */
  deadlineAt: number;
  durationMinutes: number;
  /** Submissions that already existed for this exam when the attempt started (used to reconcile uncertain submits). */
  knownSubmissionIds: number[];
  /** Set right before POST /submissions so a refresh mid-request can be reconciled. */
  submitStartedAt: number | null;
}

const PREFIX = "eduassess.attempt.v1";
export const attemptKey = (studentId: number, examId: number) => `${PREFIX}.${studentId}.${examId}`;

function isValid(x: unknown): x is AttemptState {
  if (!x || typeof x !== "object") return false;
  const s = x as AttemptState;
  return (
    s.v === 1 &&
    Number.isFinite(s.examId) &&
    Number.isFinite(s.studentId) &&
    Array.isArray(s.questionIds) &&
    Number.isFinite(s.startedAt) &&
    Number.isFinite(s.deadlineAt) &&
    typeof s.answers === "object" &&
    Object.values(s.answers).every((v) => OPTION_KEYS.includes(v as OptionKey))
  );
}

export const attemptStorage = {
  load(studentId: number, examId: number): AttemptState | null {
    try {
      const raw = localStorage.getItem(attemptKey(studentId, examId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isValid(parsed) ? { ...parsed, visited: parsed.visited ?? [], marked: parsed.marked ?? [], knownSubmissionIds: parsed.knownSubmissionIds ?? [], submitStartedAt: parsed.submitStartedAt ?? null } : null;
    } catch {
      return null;
    }
  },
  save(state: AttemptState): boolean {
    try {
      localStorage.setItem(attemptKey(state.studentId, state.examId), JSON.stringify(state));
      return true;
    } catch {
      return false; // quota exceeded / storage disabled — caller surfaces a warning
    }
  },
  clear(studentId: number, examId: number) {
    try {
      localStorage.removeItem(attemptKey(studentId, examId));
    } catch {
      /* ignore */
    }
  },
  /** All in-progress attempts for a candidate on this device. */
  listForStudent(studentId: number): AttemptState[] {
    const out: AttemptState[] = [];
    try {
      const prefix = `${PREFIX}.${studentId}.`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        const examId = Number(key.slice(prefix.length));
        const s = this.load(studentId, examId);
        if (s) out.push(s);
      }
    } catch {
      /* ignore */
    }
    return out.sort((a, b) => b.startedAt - a.startedAt);
  },
};

export function createAttempt(input: { examId: number; studentId: number; examTitle: string; questionIds: number[]; durationMinutes: number; knownSubmissionIds: number[]; now?: number }): AttemptState {
  const now = input.now ?? Date.now();
  return {
    v: 1,
    examId: input.examId,
    studentId: input.studentId,
    examTitle: input.examTitle,
    questionIds: input.questionIds,
    answers: {},
    visited: input.questionIds.length ? [input.questionIds[0]] : [],
    marked: [],
    currentIndex: 0,
    startedAt: now,
    deadlineAt: now + input.durationMinutes * 60_000,
    durationMinutes: input.durationMinutes,
    knownSubmissionIds: input.knownSubmissionIds,
    submitStartedAt: null,
  };
}

/**
 * If the question set changed after the attempt started (admin added a
 * question), keep answers for questions that still exist and adopt the new order.
 */
export function reconcileQuestions(state: AttemptState, currentIds: number[]): { state: AttemptState; changed: boolean } {
  const same = state.questionIds.length === currentIds.length && state.questionIds.every((id, i) => id === currentIds[i]);
  if (same) return { state, changed: false };
  const keep = new Set(currentIds);
  const answers: Record<number, OptionKey> = {};
  for (const [id, v] of Object.entries(state.answers)) if (keep.has(Number(id))) answers[Number(id)] = v;
  return {
    changed: true,
    state: {
      ...state,
      questionIds: currentIds,
      answers,
      visited: state.visited.filter((id) => keep.has(id)),
      marked: state.marked.filter((id) => keep.has(id)),
      currentIndex: Math.min(state.currentIndex, Math.max(0, currentIds.length - 1)),
    },
  };
}
