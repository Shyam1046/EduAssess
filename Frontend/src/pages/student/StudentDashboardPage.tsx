import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BookOpenCheck, ClipboardCheck, History, RotateCcw, Target } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/common/States";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { CandidateExamCard, CandidateExamCardSkeleton } from "@/components/exams/CandidateExamCard";
import { useCandidateExams } from "@/hooks/useCandidateExams";
import { useEvaluationsForSubmissions } from "@/hooks/queries";
import { formatClock, formatNumber, formatRelative, submissionLabel } from "@/utils/format";

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { exams, submissions, stats, local, statusOf } = useCandidateExams();
  const subIds = useMemo(() => (submissions.data ?? []).map((s) => s.submissionId), [submissions.data]);
  const evals = useEvaluationsForSubmissions(subIds);
  const examTitle = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e.title ?? "Untitled"])), [exams.data]);

  const metrics = useMemo(() => {
    const attempted = new Set((submissions.data ?? []).map((s) => s.examId)).size;
    const evaluated = [...evals.map.values()].filter((e) => e.kind === "evaluated");
    const scores = evaluated.map((e) => (e.kind === "evaluated" ? e.score : null)).filter((x): x is number => typeof x === "number");
    const anyError = [...evals.map.values()].some((e) => e.kind === "error");
    return { attempted, evaluated: evaluated.length, avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null, anyError };
  }, [submissions.data, evals.map]);

  const upcoming = useMemo(() => {
    const list = (exams.data ?? []).filter((e) => ["not-attempted", "in-progress"].includes(statusOf(e.examId).kind));
    return list.sort((a, b) => (statusOf(a.examId).kind === "in-progress" ? -1 : 0) - (statusOf(b.examId).kind === "in-progress" ? -1 : 0)).slice(0, 3);
  }, [exams.data, statusOf]);

  const inProgress = local[0];

  return (
    <>
      <PageHeader
        eyebrow={<>Candidate ID <span className="font-mono text-ink">{user?.studentId}</span></>}
        title="Welcome back!"
        description="Stay prepared. Your next assessment is waiting."
        actions={<Button asChild><Link to="/student/exams"><BookOpenCheck /> Browse examinations</Link></Button>}
      />

      {inProgress && (
        <InlineNotice
          tone="info"
          icon={<RotateCcw />}
          className="mb-6"
          title={`Continue “${inProgress.examTitle}”`}
          action={<Button size="sm" asChild><Link to={`/student/exams/${inProgress.examId}/attempt`}>Resume</Link></Button>}
        >
          {Object.keys(inProgress.answers).length} of {inProgress.questionIds.length} answered ·{" "}
          {inProgress.deadlineAt > Date.now() ? `${formatClock(inProgress.deadlineAt - Date.now())} remaining` : "Time is up. Resume to submit your saved answers."}
        </InlineNotice>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
        <StatCard label="Available Examinations" icon={<BookOpenCheck />} loading={exams.isLoading} value={exams.isError ? null : formatNumber(exams.data?.length)} unavailableReason="Couldn't reach the exam service." />
        <StatCard label="Examinations Attempted" icon={<History />} loading={submissions.isLoading} value={submissions.isError ? null : formatNumber(metrics.attempted)} unavailableReason="Couldn't load your submissions." hint={submissions.data && `${submissions.data.length} total submissions`} />
        <StatCard label="Completed Evaluations" icon={<ClipboardCheck />} loading={submissions.isLoading || evals.isLoading} value={submissions.isError || metrics.anyError ? null : formatNumber(metrics.evaluated)} unavailableReason="Couldn't reach the evaluation service." hint={submissions.data && subIds.length > metrics.evaluated ? `${subIds.length - metrics.evaluated} pending` : undefined} />
        <StatCard label="Average Score" icon={<Target />} loading={submissions.isLoading || evals.isLoading} value={submissions.isError || metrics.anyError ? null : metrics.avg == null ? "—" : formatNumber(metrics.avg, 1)} unavailableReason="Couldn't load evaluation results." hint={metrics.avg == null ? "No evaluated results yet" : "Across evaluated submissions"} />
      </section>

      <section className="mt-8" aria-labelledby="upcoming-heading">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 id="upcoming-heading" className="text-[15px] font-semibold">Up next</h2>
            <p className="text-[13px] text-muted">Examinations you haven't submitted yet</p>
          </div>
          <Button variant="ghost" size="sm" asChild><Link to="/student/exams">View all <ArrowRight /></Link></Button>
        </div>
        {exams.isError ? (
          <Card><ErrorState compact error={exams.error} onRetry={() => exams.refetch()} /></Card>
        ) : exams.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <CandidateExamCardSkeleton key={i} />)}</div>
        ) : upcoming.length === 0 ? (
          <Card><EmptyState compact icon={<BookOpenCheck />} title={exams.data!.length ? "You're all caught up" : "No examinations are available at the moment."} description={exams.data!.length ? "You've submitted every available examination." : "New examinations will appear here."} /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((e) => {
              const s = stats.get(e.examId);
              return <CandidateExamCard key={e.examId} exam={e} questionCount={s?.count ?? null} questionsLoading={s?.isLoading} status={statusOf(e.examId)} />;
            })}
          </div>
        )}
      </section>

      <Card className="mt-8 overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Your latest submissions and their evaluation status</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild><Link to="/student/results"><BarChart3 /> Results</Link></Button>
        </CardHeader>
        {submissions.isError ? (
          <ErrorState compact error={submissions.error} onRetry={() => submissions.refetch()} />
        ) : submissions.isLoading ? (
          <div className="space-y-2 px-5 pb-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : submissions.data!.length === 0 ? (
          <EmptyState compact icon={<History />} title="You haven't submitted any examinations yet." />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {submissions.data!.slice(0, 5).map((s) => {
              const st = evals.map.get(s.submissionId) ?? { kind: "loading" as const };
              return (
                <li key={s.submissionId} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{examTitle.get(s.examId ?? -1) ?? "Examination"}</div>
                    <div className="text-xs text-muted"><span className="font-mono">{submissionLabel(s.submissionId)}</span> · {formatRelative(s.submittedAt)}</div>
                  </div>
                  {st.kind === "evaluated" && <span className="text-sm font-semibold tabular">{formatNumber(st.score)}</span>}
                  <EvaluationBadge state={st} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
