import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { submissionService } from "@/services/submissions/submissionService";
import { ApiError, toApiError } from "@/services/api/errors";
import { queryKeys } from "@/lib/queryClient";
import type { SubmissionDto } from "@/types/api";
import { serializeAnswers } from "@/utils/answers";
import { attemptReducer } from "./attemptReducer";
import { attemptStorage, type AttemptState } from "./attemptStorage";

export type SubmitPhase =
  | { kind: "active" }
  | { kind: "submitting"; auto: boolean }
  /** Request outcome unknown (network drop / 5xx after the row may have been saved). */
  | { kind: "uncertain"; error: ApiError | null }
  | { kind: "checking" }
  /** Definitely not recorded; answers are intact and the candidate may retry. */
  | { kind: "failed"; error: ApiError }
  | { kind: "submitted"; submission: SubmissionDto; recovered: boolean };

/**
 * Finds a submission for this exam that didn't exist when the attempt started.
 * Uses IDs rather than timestamps because Submission.submittedAt has no timezone.
 */
export async function findRecordedSubmission(state: Pick<AttemptState, "studentId" | "examId" | "knownSubmissionIds">): Promise<SubmissionDto | null> {
  const list = await submissionService.listByStudent(state.studentId);
  const known = new Set(state.knownSubmissionIds);
  const fresh = (list ?? []).filter((s) => s.examId === state.examId && !known.has(s.submissionId)).sort((a, b) => b.submissionId - a.submissionId);
  return fresh[0] ?? null;
}

export function useAttemptSession(initial: AttemptState) {
  const qc = useQueryClient();
  const [state, dispatch] = useReducer(attemptReducer, initial);
  const [phase, setPhase] = useState<SubmitPhase>(() => (initial.submitStartedAt ? { kind: "uncertain", error: null } : { kind: "active" }));
  const [storageOk, setStorageOk] = useState(true);
  const lock = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist every change while the attempt is live.
  useEffect(() => {
    if (phase.kind === "submitted") return;
    setStorageOk(attemptStorage.save(state));
  }, [state, phase.kind]);

  const finish = useCallback(
    (submission: SubmissionDto, recovered: boolean) => {
      attemptStorage.clear(stateRef.current.studentId, stateRef.current.examId);
      qc.invalidateQueries({ queryKey: queryKeys.studentSubmissions(stateRef.current.studentId) });
      setPhase({ kind: "submitted", submission, recovered });
    },
    [qc],
  );

  const reconcile = useCallback(async () => {
    if (lock.current) return;
    lock.current = true;
    setPhase({ kind: "checking" });
    try {
      const found = await findRecordedSubmission(stateRef.current);
      if (found) finish(found, true);
      else {
        const next = { ...stateRef.current, submitStartedAt: null };
        dispatch({ type: "replace", state: next });
        attemptStorage.save(next);
        setPhase({ kind: "failed", error: new ApiError("unknown", "Your submission wasn't recorded. Your answers are still saved on this device, so you can submit again.") });
      }
    } catch (e) {
      setPhase({ kind: "uncertain", error: toApiError(e) });
    } finally {
      lock.current = false;
    }
  }, [finish]);

  const submit = useCallback(
    async (auto = false) => {
      // Client-side duplicate guard. True idempotency needs a backend key (see README).
      if (lock.current) return;
      lock.current = true;
      const s = stateRef.current;
      const marked = { ...s, submitStartedAt: Date.now() };
      // Write synchronously BEFORE the request so a refresh mid-flight is recoverable.
      attemptStorage.save(marked);
      dispatch({ type: "replace", state: marked });
      setPhase({ kind: "submitting", auto });
      try {
        const submission = await submissionService.create({ examId: s.examId, studentId: s.studentId, answers: serializeAnswers(s.answers) });
        finish(submission, false);
      } catch (e) {
        const err = toApiError(e);
        if (["network", "timeout", "server", "unknown"].includes(err.kind)) {
          // The service saves the row before calling evaluation-service, so a 5xx
          // or dropped connection may still mean it was recorded. Don't retry blindly.
          setPhase({ kind: "uncertain", error: err });
        } else {
          const next = { ...stateRef.current, submitStartedAt: null };
          dispatch({ type: "replace", state: next });
          attemptStorage.save(next);
          setPhase({ kind: "failed", error: err });
        }
      } finally {
        lock.current = false;
      }
    },
    [finish],
  );

  // A refresh during submission: check the server once, automatically (safe GET).
  const reconciledOnMount = useRef(false);
  useEffect(() => {
    if (initial.submitStartedAt && !reconciledOnMount.current) {
      reconciledOnMount.current = true;
      void reconcile();
    }
  }, [initial.submitStartedAt, reconcile]);

  return { state, dispatch, phase, setPhase, submit, reconcile, storageOk, isLocked: phase.kind !== "active" && phase.kind !== "failed" };
}
