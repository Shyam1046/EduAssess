import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Award, BarChart3, CheckCircle2, History, RefreshCw, XCircle } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/common/States";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { IdChip } from "@/components/common/IdChip";
import { ChartCard } from "@/components/charts/ChartCard";
import { ScoreHistoryChart } from "@/components/charts/ScoreHistoryChart";
import { useAuth } from "@/context/AuthContext";
import { useEvaluationsForSubmissions, useExams, useStudentSubmissions } from "@/hooks/queries";
import { cn } from "@/utils/cn";
import { examLabel, formatDate, formatDateTime, formatNumber, submissionLabel } from "@/utils/format";

export default function ResultsPage() {
  const { user } = useAuth();
  const submissions = useStudentSubmissions(user?.studentId ?? null);
  const exams = useExams();
  const ids = useMemo(() => (submissions.data ?? []).map((s) => s.submissionId), [submissions.data]);
  const evals = useEvaluationsForSubmissions(ids);
  const examById = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e])), [exams.data]);

  const rows = useMemo(
    () =>
      (submissions.data ?? []).map((s) => {
        const exam = s.examId != null ? examById.get(s.examId) : undefined;
        return { s, exam, state: evals.map.get(s.submissionId) ?? ({ kind: "loading" } as const) };
      }),
    [submissions.data, examById, evals.map],
  );

  const summary = useMemo(() => {
    const evaluated = rows.filter((r) => r.state.kind === "evaluated");
    const scores = evaluated.map((r) => (r.state.kind === "evaluated" ? r.state.score : null)).filter((x): x is number => typeof x === "number");
    const pass = evaluated.filter((r) => r.state.kind === "evaluated" && r.state.result === "PASS").length;
    const fail = evaluated.filter((r) => r.state.kind === "evaluated" && r.state.result === "FAIL").length;
    return {
      evaluated: evaluated.length,
      pending: rows.filter((r) => r.state.kind === "pending").length,
      pass,
      fail,
      avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      best: scores.length ? Math.max(...scores) : null,
      latest: evaluated[0] ?? null,
    };
  }, [rows]);

  const chartData = useMemo(
    () =>
      rows
        .filter((r) => r.state.kind === "evaluated" && typeof r.state.score === "number")
        .slice(0, 12)
        .reverse()
        .map((r) => ({
          label: r.exam?.title ?? submissionLabel(r.s.submissionId),
          score: r.state.kind === "evaluated" ? (r.state.score as number) : 0,
          pass: r.state.kind === "evaluated" ? (r.state.result === "PASS" ? true : r.state.result === "FAIL" ? false : null) : null,
        })),
    [rows],
  );

  const latest = summary.latest;
  const latestState = latest?.state.kind === "evaluated" ? latest.state : null;

  return (
    <>
      <PageHeader
        title="Results"
        description="Your evaluation results and examination history."
        actions={<Button variant="secondary" onClick={() => { submissions.refetch(); evals.refetchAll(); }} loading={submissions.isFetching && !submissions.isLoading}><RefreshCw /> Refresh</Button>}
      />

      {submissions.isError ? (
        <Card><ErrorState error={submissions.error} onRetry={() => submissions.refetch()} /></Card>
      ) : submissions.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-52 rounded-xl" /><Skeleton className="h-52 rounded-xl lg:col-span-2" /></div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<History />} title="You haven't submitted any examinations yet." description="Once you submit an examination, its evaluation result will appear here." action={<Button asChild><Link to="/student/exams">Browse examinations</Link></Button>} />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Latest result score card */}
            <Card className="relative overflow-hidden bg-navy-900 p-6 text-white">
              <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand/30 blur-3xl" />
              <div className="relative">
                <div className="flex items-center gap-2 text-[13px] text-blue-100/70"><Award className="size-4 text-accent" /> Latest result</div>
                {latestState ? (
                  <>
                    <div className="mt-4 flex items-end gap-3">
                      <span className="text-5xl font-semibold tracking-tight tabular">{formatNumber(latestState.score)}</span>
                      <span className="pb-1.5 text-sm text-blue-100/70">score</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      {latestState.result === "PASS" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/20 px-2.5 py-1 text-xs font-semibold text-green-300"><CheckCircle2 className="size-3.5" /> PASS</span>
                      ) : latestState.result === "FAIL" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/20 px-2.5 py-1 text-xs font-semibold text-red-300"><XCircle className="size-3.5" /> FAIL</span>
                      ) : (
                        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs">{latestState.raw}</span>
                      )}
                    </div>
                    <div className="mt-6 border-t border-white/10 pt-4 text-[13px]">
                      <div className="truncate font-medium">{latest!.exam?.title ?? "Examination"}</div>
                      <div className="mt-0.5 text-blue-100/60">
                        {submissionLabel(latest!.s.submissionId)} · {formatDate(latest!.s.submittedAt)}
                        {latest!.exam?.totalMarks != null && <> · exam total {formatNumber(latest!.exam.totalMarks)} marks</>}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-6 text-sm text-blue-100/80">
                    {evals.isLoading ? "Loading evaluations…" : "Your submission has been received. Results are not available yet."}
                  </div>
                )}
              </div>
            </Card>

            {/* Performance summary */}
            <Card className="p-6 lg:col-span-2">
              <h2 className="text-[15px] font-semibold">Performance summary</h2>
              <p className="mt-0.5 text-[13px] text-muted">Based on {summary.evaluated} evaluated of {rows.length} submissions</p>
              <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: "Average score", value: summary.avg == null ? "—" : formatNumber(summary.avg, 1) },
                  { label: "Best score", value: summary.best == null ? "—" : formatNumber(summary.best) },
                  { label: "Passed", value: summary.pass, cls: "text-success" },
                  { label: "Failed", value: summary.fail, cls: summary.fail ? "text-danger" : undefined },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-line px-4 py-3">
                    <dt className="text-xs text-muted">{m.label}</dt>
                    <dd className={cn("mt-1 text-2xl font-semibold tracking-tight tabular", m.cls)}>{evals.isLoading ? <Skeleton className="h-7 w-10" /> : m.value}</dd>
                  </div>
                ))}
              </dl>
              {summary.pending > 0 && <p className="mt-4 text-[13px] text-warning-ink">{summary.pending} submission(s) are awaiting evaluation.</p>}
              <p className="mt-4 text-xs leading-relaxed text-muted">Scores are graded automatically against the question bank. Scoring 40% or more of total marks is a pass.</p>
            </Card>
          </div>

          {chartData.length >= 2 && (
            <div className="mt-6">
              <ChartCard title="Score history" description="Evaluated submissions, oldest to newest" height={220}>
                <ScoreHistoryChart data={chartData} />
              </ChartCard>
            </div>
          )}

          <Card className="mt-6 overflow-hidden">
            <CardHeader>
              <div>
                <CardTitle>Examination history</CardTitle>
                <CardDescription>Every submission you've made</CardDescription>
              </div>
              <BarChart3 className="size-4 text-subtle" />
            </CardHeader>
            <Table>
              <THead>
                <tr>
                  <TH>Examination</TH>
                  <TH>Submission</TH>
                  <TH>Submitted</TH>
                  <TH>Score</TH>
                  <TH>Total marks</TH>
                  <TH>Result</TH>
                </tr>
              </THead>
              <TBody>
                {rows.map(({ s, exam, state }) => (
                  <TR key={s.submissionId}>
                    <TD className="max-w-[260px]">
                      <div className="truncate font-medium">{exam?.title ?? (exams.isLoading ? "…" : "Examination no longer listed")}</div>
                      <div className="font-mono text-2xs text-muted">{examLabel(s.examId)}</div>
                    </TD>
                    <TD><IdChip>{submissionLabel(s.submissionId)}</IdChip></TD>
                    <TD className="whitespace-nowrap text-[13px] text-muted">{formatDateTime(s.submittedAt)}</TD>
                    <TD className="text-[15px] font-semibold tabular">{state.kind === "evaluated" ? formatNumber(state.score) : <span className="text-sm font-normal text-subtle">—</span>}</TD>
                    <TD className="tabular text-muted">{exam?.totalMarks != null ? formatNumber(exam.totalMarks) : "—"}</TD>
                    <TD><EvaluationBadge state={state} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </>
  );
}
