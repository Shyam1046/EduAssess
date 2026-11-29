import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, CheckCircle2, ChevronLeft, CircleSlash, CloudOff, Eraser, Grid3x3, Keyboard, Loader2, LogOut, RefreshCw, Send, ShieldAlert, X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Logo, LogoMark } from "@/components/common/Logo";
import { ErrorState, InlineNotice } from "@/components/common/States";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { ExamTimer } from "@/components/examination/ExamTimer";
import { OptionList } from "@/components/examination/OptionList";
import { PaletteLegend, QuestionPalette } from "@/components/examination/QuestionPalette";
import { useCandidateQuestions, useExam } from "@/hooks/queries";
import { attemptStorage, reconcileQuestions, type AttemptState } from "@/features/examination/attemptStorage";
import { attemptSummary } from "@/features/examination/attemptReducer";
import { useAttemptSession, type SubmitPhase } from "@/features/examination/useAttemptSession";
import type { TimerPhase } from "@/features/examination/useCountdown";
import { evaluationService, toEvaluationState } from "@/services/evaluations/evaluationService";
import { queryKeys } from "@/lib/queryClient";
import { OPTION_KEYS, type OptionKey } from "@/types/api";
import type { CandidateQuestion } from "@/types/domain";
import { cn } from "@/utils/cn";
import { examLabel, formatDateTime, formatNumber, pluralize, submissionLabel } from "@/utils/format";
import { parseId } from "@/utils/params";

/* ------------------------------------------------------------------------- */
/* Loader: resolves the stored attempt + questions, then hands off.           */
/* ------------------------------------------------------------------------- */

export default function AttemptPage() {
  const examId = parseId(useParams().examId);
  const { user } = useAuth();
  const studentId = user?.studentId ?? null;
  const exam = useExam(examId);
  const questions = useCandidateQuestions(examId);
  const [initial] = useState<AttemptState | null>(() => (studentId != null && examId != null ? attemptStorage.load(studentId, examId) : null));

  if (examId == null || studentId == null) return <Navigate to="/student/exams" replace />;
  // No attempt on this device → start from the instructions screen.
  if (!initial) return <Navigate to={`/student/exams/${examId}/instructions`} replace />;

  if (questions.isError || exam.isError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-lg rounded-xl border border-line bg-surface shadow-card">
          <ErrorState
            error={questions.error ?? exam.error}
            title="Couldn't load the examination"
            onRetry={() => { questions.refetch(); exam.refetch(); }}
          />
          <p className="px-8 pb-8 text-center text-[13px] text-muted">Your answers so far are saved on this device. The timer keeps running while you reconnect.</p>
        </div>
      </div>
    );
  }

  if (!questions.data || !exam.data) {
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <div className="flex h-16 items-center gap-4 border-b border-line bg-surface px-6"><LogoMark /><Skeleton className="h-5 w-56" /><Skeleton className="ml-auto h-9 w-32" /></div>
        <div className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-6"><Skeleton className="h-6 w-40" /><Skeleton className="h-24 w-full" />{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
      </div>
    );
  }

  return <AttemptRunner initial={initial} questions={questions.data} examTitle={exam.data.title ?? initial.examTitle} totalMarks={exam.data.totalMarks} candidateId={studentId} />;
}

/* ------------------------------------------------------------------------- */
/* Runner                                                                    */
/* ------------------------------------------------------------------------- */

function AttemptRunner({ initial, questions, examTitle, totalMarks, candidateId }: { initial: AttemptState; questions: CandidateQuestion[]; examTitle: string; totalMarks: number | null; candidateId: number }) {
  const navigate = useNavigate();
  const [{ start, changed }] = useState(() => {
    const r = reconcileQuestions(initial, questions.map((q) => q.questionId));
    return { start: r.state, changed: r.changed };
  });
  const { state, dispatch, phase, submit, reconcile, storageOk, isLocked } = useAttemptSession(start);
  const [expired, setExpired] = useState(() => start.deadlineAt <= Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const autoSubmitted = useRef(false);

  const byId = useMemo(() => new Map(questions.map((q) => [q.questionId, q])), [questions]);
  const currentId = state.questionIds[state.currentIndex];
  const current = currentId != null ? byId.get(currentId) : undefined;
  const summary = useMemo(() => attemptSummary(state), [state]);
  const editingLocked = isLocked || expired;

  useEffect(() => {
    if (changed) toast.info("The question set was updated after you started. Answers to questions that still exist have been kept.");
    else if (initial.answers && Object.keys(initial.answers).length && !initial.submitStartedAt) toast.success("Your saved progress was restored.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before closing the tab while the attempt is live.
  useEffect(() => {
    if (phase.kind === "submitted") return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [phase.kind]);

  const onExpire = useCallback(() => {
    setExpired(true);
    setConfirmOpen(false);
    if (!autoSubmitted.current && (phase.kind === "active" || phase.kind === "failed")) {
      autoSubmitted.current = true;
      toast.warning("Time is up. Submitting your answers…");
      void submit(true);
    }
  }, [phase.kind, submit]);

  // Came back after the deadline passed while away.
  useEffect(() => {
    if (expired && !autoSubmitted.current && phase.kind === "active") {
      autoSubmitted.current = true;
      void submit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPhaseChange = useCallback((p: TimerPhase, prev: TimerPhase) => {
    if (prev === "expired") return;
    if (p === "warning") toast.warning("10 minutes remaining", { description: "Review any questions marked for review." });
    if (p === "critical") toast.warning("5 minutes remaining", { description: "Make sure every question is answered." });
    if (p === "final") toast.error("1 minute remaining", { description: "Your answers will be submitted automatically when time runs out." });
  }, []);

  const goto = useCallback((i: number) => dispatch({ type: "goto", index: i }), [dispatch]);
  const select = useCallback((key: OptionKey) => currentId != null && !editingLocked && dispatch({ type: "select", questionId: currentId, key }), [currentId, editingLocked, dispatch]);
  const isLast = state.currentIndex >= state.questionIds.length - 1;

  // Keyboard shortcuts (CBT-style).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target?.closest("input[type=text],textarea,[contenteditable],[role=dialog]")) return;
      const k = e.key.toUpperCase();
      if (["A", "B", "C", "D"].includes(k)) select(k as OptionKey);
      else if (["1", "2", "3", "4"].includes(k)) select(OPTION_KEYS[Number(k) - 1]);
      else if (e.key === "ArrowRight") goto(state.currentIndex + 1);
      else if (e.key === "ArrowLeft") goto(state.currentIndex - 1);
      else if (k === "M" && currentId != null && !editingLocked) dispatch({ type: "toggleMark", questionId: currentId });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select, goto, state.currentIndex, currentId, editingLocked, dispatch]);

  if (phase.kind === "submitted") {
    return <SubmittedView phase={phase} examTitle={examTitle} totalMarks={totalMarks} summary={summary} candidateId={candidateId} />;
  }

  if (state.questionIds.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="max-w-md rounded-xl border border-line bg-surface p-8 text-center shadow-card">
          <CircleSlash className="mx-auto size-6 text-muted" />
          <h1 className="mt-3 font-semibold">This examination has no questions</h1>
          <p className="mt-1 text-sm text-muted">Please contact your administrator.</p>
          <Button className="mt-5" variant="secondary" onClick={() => { attemptStorage.clear(state.studentId, state.examId); navigate("/student/exams"); }}>Back to examinations</Button>
        </div>
      </div>
    );
  }

  const isMarked = currentId != null && state.marked.includes(currentId);
  const selected = currentId != null ? state.answers[currentId] ?? null : null;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
          <div className="hidden md:block"><Logo /></div>
          <div className="md:hidden"><LogoMark /></div>
          <div className="mx-1 hidden h-8 w-px bg-line md:block" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold sm:text-[15px]">{examTitle}</h1>
            <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-2xs text-muted sm:text-xs">
              <span className="font-mono">{examLabel(state.examId)}</span>
              <span aria-hidden>·</span>
              <span><span className="hidden sm:inline">Candidate </span><span className="font-mono text-ink">{candidateId}</span></span>
              <span aria-hidden className="hidden sm:inline">·</span>
              <SaveIndicator ok={storageOk} />
            </div>
          </div>
          <ExamTimer deadlineAt={state.deadlineAt} onExpire={onExpire} onPhaseChange={onPhaseChange} compact />
          <Button className="hidden sm:inline-flex" onClick={() => setConfirmOpen(true)} disabled={editingLocked}>
            <Send /> Submit
          </Button>
          <Tooltip content="Leave examination">
            <Button variant="ghost" size="icon" onClick={() => setLeaveOpen(true)} aria-label="Leave examination" disabled={phase.kind === "submitting"}>
              <LogOut />
            </Button>
          </Tooltip>
        </div>
        <ProgressBar answered={summary.answered} total={summary.total} />
      </header>

      <SubmitStatusBanner phase={phase} expired={expired} onRetry={() => submit(false)} onCheck={reconcile} />

      <div className="mx-auto flex w-full max-w-[1280px] flex-1 gap-6 px-3 py-5 sm:px-5 lg:py-8">
        {/* Question */}
        <main className="min-w-0 flex-1 pb-24 lg:pb-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section key={currentId} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.14 }} aria-labelledby="question-heading" className="rounded-xl border border-line bg-surface p-5 shadow-card sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 id="question-heading" className="text-[13px] font-semibold uppercase tracking-wide text-muted">
                    Question <span className="text-ink tabular">{state.currentIndex + 1}</span> <span className="font-normal">of {state.questionIds.length}</span>
                  </h2>
                  {isMarked && <Badge tone="warning"><Bookmark className="size-3" /> Marked for review</Badge>}
                </div>
                <Badge tone="neutral">{pluralize(current?.marks ?? 0, "mark")}</Badge>
              </div>
              <p className="mb-6 whitespace-pre-wrap break-words text-[16px] font-medium leading-relaxed text-ink sm:text-[17px]">{current?.text}</p>
              {current && <OptionList name={`q-${current.questionId}`} options={current.options} selected={selected} onSelect={select} disabled={editingLocked} />}
            </motion.section>
          </AnimatePresence>

          {/* Desktop footer controls */}
          <div className="mt-4 hidden flex-wrap items-center gap-2 lg:flex">
            <Button variant="secondary" onClick={() => goto(state.currentIndex - 1)} disabled={state.currentIndex === 0}><ArrowLeft /> Previous</Button>
            <Button variant="secondary" onClick={() => currentId != null && dispatch({ type: "toggleMark", questionId: currentId })} disabled={editingLocked} aria-pressed={isMarked}>
              {isMarked ? <BookmarkCheck className="text-warning" /> : <Bookmark />} {isMarked ? "Unmark review" : "Mark for review"}
            </Button>
            <Button variant="ghost" onClick={() => currentId != null && dispatch({ type: "clear", questionId: currentId })} disabled={editingLocked || !selected}><Eraser /> Clear response</Button>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="icon" onClick={() => setShortcutsOpen(true)} aria-label="Keyboard shortcuts"><Keyboard /></Button>
              {isLast ? (
                <Button onClick={() => setConfirmOpen(true)} disabled={editingLocked}><Send /> Review &amp; submit</Button>
              ) : (
                <Button variant="navy" onClick={() => goto(state.currentIndex + 1)}>Save &amp; next <ArrowRight /></Button>
              )}
            </div>
          </div>
        </main>

        {/* Palette panel (desktop) */}
        <aside className="hidden w-[300px] shrink-0 lg:block">
          <div className="sticky top-24 space-y-4">
            <PalettePanel state={state} summary={summary} onJump={goto} />
            <Button className="w-full" size="lg" onClick={() => setConfirmOpen(true)} disabled={editingLocked}><Send /> Submit examination</Button>
          </div>
        </aside>
      </div>

      {/* Mobile footer */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-3 py-2.5 backdrop-blur lg:hidden" style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => goto(state.currentIndex - 1)} disabled={state.currentIndex === 0} aria-label="Previous question"><ChevronLeft /></Button>
          <Button variant="secondary" size="icon" onClick={() => currentId != null && dispatch({ type: "toggleMark", questionId: currentId })} disabled={editingLocked} aria-pressed={isMarked} aria-label={isMarked ? "Unmark review" : "Mark for review"}>
            {isMarked ? <BookmarkCheck className="text-warning" /> : <Bookmark />}
          </Button>
          <Button variant="secondary" size="icon" onClick={() => currentId != null && dispatch({ type: "clear", questionId: currentId })} disabled={editingLocked || !selected} aria-label="Clear response"><Eraser /></Button>
          <Button variant="secondary" className="px-3" onClick={() => setPaletteOpen(true)} aria-label="Open question palette">
            <Grid3x3 /> <span className="tabular">{summary.answered}/{summary.total}</span>
          </Button>
          {isLast ? (
            <Button className="flex-1" onClick={() => setConfirmOpen(true)} disabled={editingLocked}><Send /> Submit</Button>
          ) : (
            <Button variant="navy" className="flex-1" onClick={() => goto(state.currentIndex + 1)}>Next <ArrowRight /></Button>
          )}
        </div>
      </div>

      {/* Mobile palette sheet */}
      <AnimatePresence>
        {paletteOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-navy-950/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPaletteOpen(false)} />
            <motion.div role="dialog" aria-modal="true" aria-label="Question palette" className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-surface p-4 shadow-pop lg:hidden" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Questions</h2>
                <Button variant="ghost" size="icon-sm" onClick={() => setPaletteOpen(false)} aria-label="Close"><X /></Button>
              </div>
              <PalettePanel state={state} summary={summary} onJump={(i) => { goto(i); setPaletteOpen(false); }} bare />
              <Button className="mt-4 w-full" size="lg" onClick={() => { setPaletteOpen(false); setConfirmOpen(true); }} disabled={editingLocked}><Send /> Submit examination</Button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <SubmitConfirmDialog open={confirmOpen} onOpenChange={setConfirmOpen} summary={summary} submitting={phase.kind === "submitting"} onConfirm={() => { setConfirmOpen(false); void submit(false); }} onReviewMarked={() => { const i = state.questionIds.findIndex((id) => state.marked.includes(id)); if (i >= 0) goto(i); setConfirmOpen(false); }} onReviewUnanswered={() => { const i = state.questionIds.findIndex((id) => !(id in state.answers)); if (i >= 0) goto(i); setConfirmOpen(false); }} />

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="Leave the examination?"
        tone="primary"
        confirmLabel="Leave for now"
        description="Your answers are saved on this device and you can come back to continue. The timer keeps running while you're away, and if time runs out your saved answers are only submitted when you come back to this page."
        onConfirm={() => { setLeaveOpen(false); navigate("/student/attempts"); }}
      />

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Keyboard shortcuts</DialogTitle></DialogHeader>
          <DialogBody className="pb-6">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              {[["A – D or 1 – 4", "Select an option"], ["→", "Next question"], ["←", "Previous question"], ["M", "Mark / unmark for review"]].map(([k, v]) => (
                <div key={k} className="contents"><dt><kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-xs">{k}</kbd></dt><dd className="text-muted">{v}</dd></div>
              ))}
            </dl>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

function SaveIndicator({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="hidden items-center gap-1 text-success sm:inline-flex"><CheckCircle2 className="size-3" /> Saved on this device</span>
  ) : (
    <Tooltip content="Your browser blocked local storage. Answers will be lost if you refresh. Don't close this tab.">
      <span className="inline-flex items-center gap-1 font-medium text-danger"><CloudOff className="size-3" /> Not saving locally</span>
    </Tooltip>
  );
}

function ProgressBar({ answered, total }: { answered: number; total: number }) {
  const pct = total ? (answered / total) * 100 : 0;
  return (
    <div className="h-0.5 w-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered} aria-label="Questions answered">
      <motion.div className="h-full bg-brand" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.25 }} />
    </div>
  );
}

function PalettePanel({ state, summary, onJump, bare }: { state: AttemptState; summary: ReturnType<typeof attemptSummary>; onJump: (i: number) => void; bare?: boolean }) {
  return (
    <div className={cn(!bare && "rounded-xl border border-line bg-surface p-4 shadow-card")}>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Answered", value: summary.answered, cls: "text-success" },
          { label: "Unanswered", value: summary.unanswered, cls: "text-danger" },
          { label: "For review", value: summary.marked, cls: "text-warning-ink" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg bg-canvas px-2 py-2">
            <div className={cn("text-lg font-semibold tabular", s.cls)}>{s.value}</div>
            <div className="text-2xs text-muted">{s.label}</div>
          </div>
        ))}
      </div>
      <QuestionPalette state={state} onJump={onJump} />
      <div className="mt-4 border-t border-line pt-4"><PaletteLegend /></div>
    </div>
  );
}

function SubmitStatusBanner({ phase, expired, onRetry, onCheck }: { phase: SubmitPhase; expired: boolean; onRetry: () => void; onCheck: () => void }) {
  let content: React.ReactNode = null;
  if (phase.kind === "submitting") {
    content = <InlineNotice tone="info" icon={<Loader2 className="animate-spin" />} title={phase.auto ? "Time is up. Submitting your answers…" : "Submitting your answers…"}>Please keep this page open.</InlineNotice>;
  } else if (phase.kind === "checking") {
    content = <InlineNotice tone="info" icon={<Loader2 className="animate-spin" />} title="Checking whether your submission was recorded…" />;
  } else if (phase.kind === "uncertain") {
    content = (
      <InlineNotice tone="warning" icon={<CloudOff />} title="We couldn't confirm your submission" action={<Button size="sm" variant="secondary" onClick={onCheck}><RefreshCw /> Check status</Button>}>
        {phase.error?.message ?? "The connection was interrupted."} It may still have been saved. Check its status before you submit again. Your answers are safe on this device.
      </InlineNotice>
    );
  } else if (phase.kind === "failed") {
    content = (
      <InlineNotice tone="danger" icon={<ShieldAlert />} title="Submission not recorded" action={<Button size="sm" onClick={onRetry}><Send /> Submit again</Button>}>
        {phase.error.message}
      </InlineNotice>
    );
  } else if (expired) {
    content = <InlineNotice tone="danger" icon={<AlertTriangle />} title="Time is up">Answers are locked.</InlineNotice>;
  }
  if (!content) return null;
  return <div className="mx-auto w-full max-w-[1280px] px-3 pt-4 sm:px-5">{content}</div>;
}

function SubmitConfirmDialog({ open, onOpenChange, summary, submitting, onConfirm, onReviewMarked, onReviewUnanswered }: { open: boolean; onOpenChange: (o: boolean) => void; summary: ReturnType<typeof attemptSummary>; submitting: boolean; onConfirm: () => void; onReviewMarked: () => void; onReviewUnanswered: () => void }) {
  const [ack, setAck] = useState(false);
  useEffect(() => setAck(false), [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Submit your examination?</DialogTitle>
          <DialogDescription>Once you submit, you can't change your answers.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4 pb-5">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
            {[
              { label: "Total", value: summary.total, cls: "text-ink" },
              { label: "Answered", value: summary.answered, cls: "text-success" },
              { label: "Unanswered", value: summary.unanswered, cls: summary.unanswered ? "text-danger" : "text-ink" },
              { label: "For review", value: summary.marked, cls: summary.marked ? "text-warning-ink" : "text-ink" },
            ].map((s) => (
              <div key={s.label} className="bg-surface px-3 py-3 text-center">
                <dd className={cn("text-xl font-semibold tabular", s.cls)}>{s.value}</dd>
                <dt className="text-xs text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
          {(summary.unanswered > 0 || summary.marked > 0) && (
            <InlineNotice tone="warning" icon={<AlertTriangle />}>
              {summary.unanswered > 0 && <>You have {pluralize(summary.unanswered, "unanswered question")}. </>}
              {summary.marked > 0 && <>{pluralize(summary.marked, "question is", "questions are")} still marked for review.</>}
              <div className="mt-2 flex flex-wrap gap-2">
                {summary.unanswered > 0 && <Button size="sm" variant="secondary" onClick={onReviewUnanswered}>Go to first unanswered</Button>}
                {summary.marked > 0 && <Button size="sm" variant="secondary" onClick={onReviewMarked}>Go to first marked</Button>}
              </div>
            </InlineNotice>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
            <span>I understand that my answers will be final once submitted.</span>
          </label>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>Keep working</Button>
          <Button onClick={onConfirm} disabled={!ack} loading={submitting}><Send /> Submit examination</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------- */

function SubmittedView({ phase, examTitle, totalMarks, summary, candidateId }: { phase: Extract<SubmitPhase, { kind: "submitted" }>; examTitle: string; totalMarks: number | null; summary: ReturnType<typeof attemptSummary>; candidateId: number }) {
  const sid = phase.submission.submissionId;
  const evaluation = useQuery({
    queryKey: queryKeys.evaluationForSubmission(sid),
    queryFn: ({ signal }) => evaluationService.forSubmission(sid, signal),
  });
  const state = evaluation.isLoading ? ({ kind: "loading" } as const) : evaluation.isError ? ({ kind: "error", message: (evaluation.error as Error).message } as const) : toEvaluationState(evaluation.data);

  // One delayed re-check if pending (no continuous polling).
  const rechecked = useRef(false);
  useEffect(() => {
    if (state.kind === "pending" && !rechecked.current) {
      rechecked.current = true;
      const t = setTimeout(() => evaluation.refetch(), 4000);
      return () => clearTimeout(t);
    }
  }, [state.kind, evaluation]);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="flex h-16 items-center border-b border-line bg-surface px-5"><Logo /></header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full max-w-xl rounded-2xl border border-line bg-surface shadow-card">
          <div className="border-b border-line px-6 py-8 text-center sm:px-10">
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }} className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="size-7" />
            </motion.div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Examination submitted</h1>
            <p className="mt-1.5 text-sm text-muted">
              {state.kind === "evaluated" ? "Your answers have been submitted and evaluated." : "Your answers have been submitted successfully. Evaluation is pending."}
            </p>
            {phase.recovered && <p className="mt-2 text-xs text-muted">We confirmed this submission with the server after the connection was interrupted.</p>}
          </div>
          <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
            {[
              { label: "Submission ID", value: <span className="font-mono">{submissionLabel(sid)}</span> },
              { label: "Submitted", value: formatDateTime(phase.submission.submittedAt) },
              { label: "Answered", value: `${summary.answered} of ${summary.total}` },
            ].map((d) => (
              <div key={d.label} className="bg-surface px-5 py-4">
                <dt className="text-xs text-muted">{d.label}</dt>
                <dd className="mt-1 text-sm font-medium">{d.value}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-4 px-6 py-6 sm:px-8">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3">
              <div>
                <div className="text-xs text-muted">Evaluation</div>
                <div className="mt-1 flex items-center gap-2">
                  <EvaluationBadge state={state} />
                  {state.kind === "evaluated" && (
                    <span className="text-sm">
                      Score <span className="font-semibold tabular">{formatNumber(state.score)}</span>
                      {totalMarks != null && <span className="text-muted"> · exam total {formatNumber(totalMarks)} marks</span>}
                    </span>
                  )}
                </div>
              </div>
              {state.kind !== "evaluated" && (
                <Button size="sm" variant="secondary" onClick={() => evaluation.refetch()} loading={evaluation.isFetching}><RefreshCw /> Check again</Button>
              )}
            </div>
            <p className="text-xs text-muted">{examTitle} · Candidate {candidateId}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button asChild className="flex-1"><Link to="/student/results">View results</Link></Button>
              <Button asChild variant="secondary" className="flex-1"><Link to="/student/dashboard">Back to dashboard</Link></Button>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
