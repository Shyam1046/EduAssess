import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, History, PlayCircle, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/common/States";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { attemptStorage, type AttemptState } from "@/features/examination/attemptStorage";
import { useEvaluationsForSubmissions, useExams, useStudentSubmissions } from "@/hooks/queries";
import { examLabel, formatClock, formatDateTime, formatNumber, submissionLabel } from "@/utils/format";

export default function MyExaminationsPage() {
  const { user } = useAuth();
  const studentId = user?.studentId ?? null;
  const [version, setVersion] = useState(0);
  const local = useMemo(() => (studentId != null ? attemptStorage.listForStudent(studentId) : []), [studentId, version]);
  const submissions = useStudentSubmissions(studentId);
  const exams = useExams();
  const ids = useMemo(() => (submissions.data ?? []).map((s) => s.submissionId), [submissions.data]);
  const evals = useEvaluationsForSubmissions(ids);
  const examTitle = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e.title ?? "Untitled"])), [exams.data]);
  const [discarding, setDiscarding] = useState<AttemptState | null>(null);

  return (
    <>
      <PageHeader title="My Examinations" description="Attempts in progress on this device and every examination you've submitted." />

      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>In progress</CardTitle>
            <CardDescription>Saved in this browser. Resume them on this device.</CardDescription>
          </div>
        </CardHeader>
        {local.length === 0 ? (
          <EmptyState compact icon={<PlayCircle />} title="No attempts in progress" description="When you start an examination, your progress is saved here until you submit." action={<Button size="sm" variant="secondary" asChild><Link to="/student/exams">Browse examinations</Link></Button>} />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {local.map((a) => {
              const left = a.deadlineAt - Date.now();
              return (
                <li key={a.examId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{a.examTitle}</span>
                      {left > 0 ? <Badge tone="brand" dot>In progress</Badge> : <Badge tone="danger">Time expired. Not submitted</Badge>}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="font-mono">{examLabel(a.examId)}</span>
                      <span>{Object.keys(a.answers).length} of {a.questionIds.length} answered</span>
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {left > 0 ? `${formatClock(left)} left` : "Deadline passed"}</span>
                      <span>Started {new Date(a.startedAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setDiscarding(a)}><Trash2 /> Discard</Button>
                    <Button size="sm" asChild><Link to={`/student/exams/${a.examId}/attempt`}><RotateCcw /> {left > 0 ? "Resume" : "Submit saved answers"}</Link></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Submitted</CardTitle>
            <CardDescription>Recorded by the submission service</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild><Link to="/student/results">View results</Link></Button>
        </CardHeader>
        {submissions.isError ? (
          <ErrorState compact error={submissions.error} onRetry={() => submissions.refetch()} />
        ) : submissions.isLoading ? (
          <div className="space-y-2 px-5 pb-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : submissions.data!.length === 0 ? (
          <EmptyState compact icon={<History />} title="You haven't submitted any examinations yet." />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {submissions.data!.map((s) => {
              const st = evals.map.get(s.submissionId) ?? { kind: "loading" as const };
              return (
                <li key={s.submissionId} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{examTitle.get(s.examId ?? -1) ?? "Examination"}</div>
                    <div className="text-xs text-muted"><span className="font-mono">{submissionLabel(s.submissionId)}</span> · {formatDateTime(s.submittedAt)}</div>
                  </div>
                  {st.kind === "evaluated" && <span className="text-sm font-semibold tabular">{formatNumber(st.score)}</span>}
                  <EvaluationBadge state={st} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={!!discarding}
        onOpenChange={(o) => !o && setDiscarding(null)}
        title="Discard this attempt?"
        description={`Your saved answers for “${discarding?.examTitle}” will be deleted from this device. Nothing has been submitted, so nothing is recorded on the server.`}
        confirmLabel="Discard attempt"
        onConfirm={() => {
          if (discarding) attemptStorage.clear(discarding.studentId, discarding.examId);
          setDiscarding(null);
          setVersion((v) => v + 1);
        }}
      />
    </>
  );
}
