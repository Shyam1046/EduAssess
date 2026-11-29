import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ClipboardCheck, ClipboardList, FileStack, LibraryBig, Plus, Server } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/common/States";
import { IdChip } from "@/components/common/IdChip";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { ChartCard } from "@/components/charts/ChartCard";
import { ActivityChart, ExamPerformanceChart, PassFailChart, SubmissionsByExamChart } from "@/components/charts/DashboardCharts";
import { ExamFormDialog } from "@/components/exams/ExamFormDialog";
import { evaluationStateFrom, useEvaluationIndex, useExams, useGatewayInstance, useQuestionStats, useSubmissions } from "@/hooks/queries";
import { examLabel, formatMinutes, formatNumber, formatRelative, formatShortDay, parseServerDate, submissionLabel } from "@/utils/format";

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const ACTIVITY_DAYS = 14;

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const exams = useExams();
  const submissions = useSubmissions();
  const evals = useEvaluationIndex();
  const instance = useGatewayInstance();
  const ids = useMemo(() => (exams.data ?? []).map((e) => e.examId), [exams.data]);
  const qstats = useQuestionStats(ids, "admin");
  const [createOpen, setCreateOpen] = useState(false);

  const examTitle = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e.title ?? "Untitled"])), [exams.data]);

  // --- Derived metrics (no analytics API exists; everything comes from list endpoints) ---
  const questionTotal = useMemo(() => {
    const values = [...qstats.values()];
    if (values.some((v) => v.isLoading)) return { loading: true, value: null as number | null };
    if (values.some((v) => v.isError)) return { loading: false, value: null };
    return { loading: false, value: values.reduce((s, v) => s + (v.count ?? 0), 0) };
  }, [qstats]);

  const activity = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (ACTIVITY_DAYS - 1 - i));
      return { key: d.toDateString(), day: formatShortDay(d), submissions: 0 };
    });
    const idx = new Map(days.map((d, i) => [d.key, i]));
    let inRange = 0;
    for (const s of submissions.data ?? []) {
      const d = parseServerDate(s.submittedAt);
      if (!d) continue;
      d.setHours(0, 0, 0, 0);
      const i = idx.get(d.toDateString());
      if (i != null) {
        days[i].submissions++;
        inRange++;
      }
    }
    return { days, inRange };
  }, [submissions.data]);

  const byExam = useMemo(() => {
    const counts = new Map<number, number>();
    for (const s of submissions.data ?? []) if (s.examId != null) counts.set(s.examId, (counts.get(s.examId) ?? 0) + 1);
    return [...counts.entries()]
      .map(([id, n]) => ({ name: examTitle.get(id) ?? examLabel(id), submissions: n }))
      .sort((a, b) => b.submissions - a.submissions)
      .slice(0, 6);
  }, [submissions.data, examTitle]);

  const passFail = useMemo(() => {
    let pass = 0, fail = 0;
    for (const e of evals.data ?? []) {
      const r = e.resultStatus?.toUpperCase();
      if (r === "PASS") pass++;
      else if (r === "FAIL") fail++;
    }
    return { pass, fail };
  }, [evals.data]);

  const performance = useMemo(() => {
    const examOf = new Map((submissions.data ?? []).map((s) => [s.submissionId, s.examId]));
    const agg = new Map<number, { sum: number; n: number }>();
    for (const e of evals.data ?? []) {
      const examId = e.submissionId != null ? examOf.get(e.submissionId) : null;
      if (examId == null || typeof e.score !== "number") continue;
      const a = agg.get(examId) ?? { sum: 0, n: 0 };
      a.sum += e.score;
      a.n++;
      agg.set(examId, a);
    }
    return [...agg.entries()].map(([id, a]) => ({ name: examTitle.get(id) ?? examLabel(id), average: Math.round((a.sum / a.n) * 10) / 10, evaluations: a.n })).slice(0, 8);
  }, [evals.data, submissions.data, examTitle]);

  const firstLoad = exams.isLoading && submissions.isLoading;

  return (
    <>
      <PageHeader
        title={`${greeting()}, Administrator`}
        description="Your examination operations at a glance."
        actions={
          <>
            <Button variant="secondary" asChild><Link to="/admin/question-bank"><LibraryBig /> Question bank</Link></Button>
            <Button onClick={() => setCreateOpen(true)}><Plus /> New examination</Button>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
        <StatCard label="Total Examinations" icon={<FileStack />} loading={exams.isLoading} value={exams.isError ? null : formatNumber(exams.data?.length)} unavailableReason="The exam service couldn't be reached." hint={exams.data && `${[...qstats.values()].filter((s) => s.count === 0).length} without questions`} />
        <StatCard label="Total Questions" icon={<LibraryBig />} loading={exams.isLoading || questionTotal.loading} value={exams.isError || questionTotal.value == null ? null : formatNumber(questionTotal.value)} unavailableReason="One or more question sets couldn't be loaded." hint="Across all examinations" />
        <StatCard label="Total Submissions" icon={<ClipboardList />} loading={submissions.isLoading} value={submissions.isError ? null : formatNumber(submissions.data?.length)} unavailableReason="The submission service couldn't be reached." hint={submissions.data && `${activity.inRange} in the last ${ACTIVITY_DAYS} days`} />
        <StatCard label="Evaluations Completed" icon={<ClipboardCheck />} loading={evals.isLoading} value={evals.isError ? null : formatNumber(evals.data?.length)} unavailableReason="The evaluation service couldn't be reached." hint={evals.data && submissions.data ? `${Math.max(0, submissions.data.length - evals.index.size)} awaiting evaluation` : undefined} />
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-3" aria-label="Analytics">
        <div className="lg:col-span-2">
          <ChartCard
            title="Examination activity"
            description={`Submissions per day, last ${ACTIVITY_DAYS} days`}
            loading={submissions.isLoading}
            empty={submissions.isError || activity.inRange === 0}
            emptyText={submissions.isError ? "Submission data is unavailable." : `No submissions in the last ${ACTIVITY_DAYS} days.`}
          >
            <ActivityChart data={activity.days} />
          </ChartCard>
        </div>
        <ChartCard title="Pass vs fail" description="All completed evaluations" loading={evals.isLoading} empty={evals.isError || passFail.pass + passFail.fail === 0} emptyText={evals.isError ? "Evaluation data is unavailable." : "No evaluations have been completed yet."}>
          <PassFailChart pass={passFail.pass} fail={passFail.fail} />
        </ChartCard>
        <div className="lg:col-span-2">
          <ChartCard title="Examination-wise performance" description="Average evaluation score per examination" loading={evals.isLoading || submissions.isLoading} empty={performance.length === 0} emptyText="Performance appears once evaluated submissions can be matched to examinations.">
            <ExamPerformanceChart data={performance} />
          </ChartCard>
        </div>
        <ChartCard title="Submission distribution" description="Top examinations by submissions" loading={submissions.isLoading || exams.isLoading} empty={byExam.length === 0} emptyText="No submissions to distribute yet.">
          <SubmissionsByExamChart data={byExam} />
        </ChartCard>
      </section>

      <section className="mt-6 grid gap-6 2xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Recent examinations</CardTitle>
              <CardDescription>Newest first</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild><Link to="/admin/exams">View all <ArrowRight /></Link></Button>
          </CardHeader>
          {exams.isError ? (
            <ErrorState compact error={exams.error} onRetry={() => exams.refetch()} />
          ) : exams.data?.length === 0 ? (
            <EmptyState compact icon={<FileStack />} title="No examinations yet" action={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> Create examination</Button>} />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Examination</TH>
                  <TH>Exam ID</TH>
                  <TH>Duration</TH>
                  <TH>Marks</TH>
                  <TH>Questions</TH>
                  <TH className="w-10"><span className="sr-only">Actions</span></TH>
                </tr>
              </THead>
              <TBody>
                {firstLoad || exams.isLoading
                  ? Array.from({ length: 4 }).map((_, i) => <TR key={i}><TD colSpan={6}><Skeleton className="h-4 w-full" /></TD></TR>)
                  : exams.data!.slice(0, 5).map((e) => {
                      const s = qstats.get(e.examId);
                      return (
                        <TR key={e.examId} className="cursor-pointer" onClick={() => navigate(`/admin/exams/${e.examId}`)}>
                          <TD className="max-w-[200px] truncate font-medium">{e.title}</TD>
                          <TD><IdChip>{examLabel(e.examId)}</IdChip></TD>
                          <TD className="whitespace-nowrap text-muted tabular">{formatMinutes(e.duration)}</TD>
                          <TD className="tabular">{formatNumber(e.totalMarks)}</TD>
                          <TD className="tabular">{s?.isLoading ? "…" : s?.count ?? "—"}</TD>
                          <TD><ArrowRight className="size-4 text-subtle" /></TD>
                        </TR>
                      );
                    })}
              </TBody>
            </Table>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Recent submissions</CardTitle>
              <CardDescription>Latest candidate activity</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild><Link to="/admin/submissions">View all <ArrowRight /></Link></Button>
          </CardHeader>
          {submissions.isError ? (
            <ErrorState compact error={submissions.error} onRetry={() => submissions.refetch()} />
          ) : submissions.data?.length === 0 ? (
            <EmptyState compact icon={<ClipboardList />} title="No submissions yet" description="Candidate submissions will appear here." />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Submission</TH>
                  <TH>Student ID</TH>
                  <TH>Examination</TH>
                  <TH>Submitted</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {submissions.isLoading
                  ? Array.from({ length: 4 }).map((_, i) => <TR key={i}><TD colSpan={5}><Skeleton className="h-4 w-full" /></TD></TR>)
                  : submissions.data!.slice(0, 5).map((s) => (
                      <TR key={s.submissionId} className="cursor-pointer" onClick={() => navigate(`/admin/submissions/${s.submissionId}`)}>
                        <TD><IdChip>{submissionLabel(s.submissionId)}</IdChip></TD>
                        <TD className="font-mono text-xs tabular">{s.studentId ?? "—"}</TD>
                        <TD className="max-w-[160px] truncate">{examTitle.get(s.examId ?? -1) ?? examLabel(s.examId)}</TD>
                        <TD className="whitespace-nowrap text-muted">{formatRelative(s.submittedAt)}</TD>
                        <TD><EvaluationBadge state={evaluationStateFrom(evals.index, s.submissionId, { isLoading: evals.isLoading, isError: evals.isError })} /></TD>
                      </TR>
                    ))}
              </TBody>
            </Table>
          )}
        </Card>
      </section>

      <div className="mt-6 flex items-center gap-2 text-xs text-muted">
        <Server className="size-3.5" />
        {instance.isLoading ? "Checking service routing…" : instance.isError ? "Couldn't reach the exam service instance endpoint." : <span>{instance.data} <span className="text-subtle">(through the API gateway)</span></span>}
      </div>

      <ExamFormDialog open={createOpen} onOpenChange={setCreateOpen} onSaved={(e) => navigate(`/admin/exams/${e.examId}`)} />
    </>
  );
}
