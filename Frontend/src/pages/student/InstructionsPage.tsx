import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, Clock, FileQuestion, Grid3x3, Info, PlayCircle, RotateCcw, Save, Send, ShieldAlert, Trophy, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, InlineNotice } from "@/components/common/States";
import { KeyValueGrid } from "@/components/common/KeyValue";
import { useCandidateQuestions, useExam, useStudentSubmissions } from "@/hooks/queries";
import { attemptStorage, createAttempt } from "@/features/examination/attemptStorage";
import { isApiError } from "@/services/api/errors";
import { examLabel, formatClock, formatDateTime, formatMinutes, formatNumber, submissionLabel } from "@/utils/format";
import { parseId } from "@/utils/params";

const RULES = [
  { icon: Clock, title: "The examination is timed", text: "The countdown starts when you select Start examination and keeps running even if you leave the page. When it reaches zero, your answers are submitted automatically if this page is open." },
  { icon: Grid3x3, title: "Move between questions freely", text: "Use Previous and Save & next, or jump to any question from the palette. The palette shows answered (green), unanswered (red), marked (orange) and not-visited (grey) questions." },
  { icon: Bookmark, title: "Mark questions for review", text: "Flag any question you want to come back to. Marked questions are still submitted if they have an answer." },
  { icon: Save, title: "Answers are saved on this device", text: "Your progress is stored in this browser after every change, so an accidental refresh won't lose it. It isn't saved to the server until you submit." },
  { icon: Send, title: "Submit once", text: "Before you submit, you'll see a summary of answered, unanswered and marked questions. You can't change your answers after submitting." },
];

export default function InstructionsPage() {
  const examId = parseId(useParams().examId);
  const navigate = useNavigate();
  const { user } = useAuth();
  const studentId = user?.studentId ?? null;
  const exam = useExam(examId);
  const questions = useCandidateQuestions(examId);
  const history = useStudentSubmissions(studentId);
  const [agreed, setAgreed] = useState(false);

  const existing = studentId != null && examId != null ? attemptStorage.load(studentId, examId) : null;
  const previous = (history.data ?? []).filter((s) => s.examId === examId);

  if (examId == null) return <ErrorState title="Invalid examination" error={new Error("The examination ID in the address isn't valid.")} />;
  if (exam.isError) {
    const notFound = isApiError(exam.error, "not_found", "server");
    return (
      <Card>
        <ErrorState title={notFound ? "Examination not found" : undefined} error={notFound ? new Error("This examination doesn't exist or is no longer available.") : exam.error} onRetry={() => exam.refetch()} />
        <div className="flex justify-center pb-10"><Button variant="secondary" asChild><Link to="/student/exams"><ArrowLeft /> Available examinations</Link></Button></div>
      </Card>
    );
  }

  const e = exam.data;
  const qCount = questions.data?.length ?? null;
  const blocked = !e || !questions.data || qCount === 0 || !e.duration || e.duration <= 0 || studentId == null || previous.length > 0;
  const historyReady = !history.isLoading;

  const start = () => {
    if (blocked || !e || !questions.data || studentId == null) return;
    if (history.isError) {
      toast.error("Couldn't load your submission history", { description: "Please try again so a duplicate submission can be detected if your connection drops." });
      return;
    }
    const attempt = createAttempt({
      examId: e.examId,
      studentId,
      examTitle: e.title ?? "Examination",
      questionIds: questions.data.map((q) => q.questionId),
      durationMinutes: e.duration!,
      knownSubmissionIds: previous.map((s) => s.submissionId),
    });
    if (!attemptStorage.save(attempt)) {
      toast.error("Your browser is blocking local storage", { description: "Progress can't be saved if the page refreshes. Enable site storage and try again." });
      return;
    }
    navigate(`/student/exams/${e.examId}/attempt`);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow={<Link to="/student/exams" className="inline-flex items-center gap-1 hover:text-ink"><ArrowLeft className="size-3.5" /> Available examinations</Link>}
        title={e ? e.title : <Skeleton className="h-8 w-72" />}
        description={e ? <>Read the instructions carefully before you begin · <span className="font-mono">{examLabel(e.examId)}</span></> : undefined}
      />

      <KeyValueGrid
        columns={3}
        items={[
          { label: "Duration", value: e ? formatMinutes(e.duration) : <Skeleton className="h-6 w-16" /> },
          { label: "Questions", value: questions.isLoading ? <Skeleton className="h-6 w-10" /> : questions.isError ? "—" : formatNumber(qCount) },
          { label: "Total marks", value: e ? formatNumber(e.totalMarks) : <Skeleton className="h-6 w-16" /> },
        ]}
      />

      {existing && (
        <InlineNotice tone="info" icon={<RotateCcw />} className="mt-5" title="You have an attempt in progress on this device" action={<Button size="sm" onClick={() => navigate(`/student/exams/${examId}/attempt`)}>Resume</Button>}>
          {Object.keys(existing.answers).length} of {existing.questionIds.length} answered ·{" "}
          {existing.deadlineAt > Date.now() ? `about ${formatClock(existing.deadlineAt - Date.now()).slice(0, 5)} (hh:mm) left` : "time has run out; resume to submit your saved answers"}
        </InlineNotice>
      )}
      {previous.length > 0 && !existing && (
        <InlineNotice tone="info" icon={<Trophy />} className="mt-5" title="You have already submitted this examination" action={<Button size="sm" variant="secondary" asChild><Link to="/student/results">View results</Link></Button>}>
          Recorded as {submissionLabel(previous[0].submissionId)} on {formatDateTime(previous[0].submittedAt)}. Only one submission per examination is allowed.
        </InlineNotice>
      )}
      {questions.isError && <ErrorState compact className="mt-5" error={questions.error} onRetry={() => questions.refetch()} />}
      {questions.data && qCount === 0 && (
        <InlineNotice tone="warning" icon={<FileQuestion />} className="mt-5" title="This examination isn't ready">It doesn't have any questions yet. Please check back later or contact your administrator.</InlineNotice>
      )}

      <Card className="mt-6 p-6 sm:p-8">
        <h2 className="text-[15px] font-semibold">Instructions</h2>
        <ol className="mt-5 space-y-5">
          {RULES.map((r, i) => (
            <li key={r.title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"><r.icon className="size-4" /></span>
              <div>
                <div className="text-sm font-medium"><span className="mr-1 text-muted tabular">{i + 1}.</span>{r.title}</div>
                <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{r.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-7 space-y-3">
          <InlineNotice tone="warning" icon={<ShieldAlert />} title="About time limits">
            Your countdown runs in this browser. Keep this page open until you submit. If your browser closes or your connection drops when time runs out, automatic submission can't be guaranteed.
          </InlineNotice>
          <InlineNotice tone="info" icon={<WifiOff />}>
            If your connection drops, keep answering. Your answers stay saved on this device and you can submit once you're back online.
          </InlineNotice>
        </div>

        <div className="mt-7 flex flex-col gap-5 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Checkbox id="agree" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" disabled={blocked} />
            <Label htmlFor="agree" className="font-normal leading-relaxed">I have read the instructions and I'm ready to begin. I understand the timer starts immediately.</Label>
          </div>
          <Button size="lg" onClick={start} disabled={!agreed || blocked || !historyReady || !!existing} className="shrink-0">
            <PlayCircle /> Start examination
          </Button>
        </div>
        {!!existing && <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><Info className="size-3.5" /> Resume your attempt in progress instead of starting a new one.</p>}
      </Card>
    </div>
  );
}
