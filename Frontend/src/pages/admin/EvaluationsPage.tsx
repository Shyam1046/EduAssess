import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardCheck, ExternalLink, Eye, Info, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, InlineNotice, NoResults } from "@/components/common/States";
import { Pagination, SortableTH, TableSkeletonRows, TableToolbar } from "@/components/common/DataTable";
import { SearchInput } from "@/components/common/SearchInput";
import { IdChip } from "@/components/common/IdChip";
import { EvaluationBadge, ResultBadge } from "@/components/common/StatusBadge";
import { KeyValueGrid } from "@/components/common/KeyValue";
import { useEvaluation, useEvaluations, useExams, useSubmissions } from "@/hooks/queries";
import { useTableState } from "@/hooks/useTableState";
import { cn } from "@/utils/cn";
import { examLabel, formatNumber, submissionLabel } from "@/utils/format";

type Row =
  | { kind: "evaluated"; key: string; evaluationId: number; submissionId: number | null; score: number | null; status: string | null; examId: number | null }
  | { kind: "pending"; key: string; submissionId: number; examId: number | null };

type Tab = "all" | "PASS" | "FAIL" | "pending";
type SortKey = "evaluation" | "submission" | "score";

function EvaluationDetailDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  // Deliberately uses GET /api/evaluations/{id} so the record shown is fresh from the service.
  const q = useEvaluation(id);
  return (
    <Dialog open={id != null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Evaluation #{id}</DialogTitle>
          <DialogDescription>Record from the evaluation service</DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          {q.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : q.isError ? (
            <ErrorState compact error={q.error} onRetry={() => q.refetch()} />
          ) : q.data ? (
            <KeyValueGrid
              columns={3}
              items={[
                { label: "Submission", value: submissionLabel(q.data.submissionId) },
                { label: "Score", value: formatNumber(q.data.score) },
                { label: "Result", value: <ResultBadge status={q.data.resultStatus} /> },
              ]}
            />
          ) : null}
          <p className="mt-4 text-xs leading-relaxed text-muted">PASS means scoring at least 40% of total marks (or a score of 40+ when total marks are unspecified).</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {q.data?.submissionId != null && (
            <Button asChild><Link to={`/admin/submissions/${q.data.submissionId}`}><ExternalLink /> Open submission</Link></Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function EvaluationsPage() {
  const navigate = useNavigate();
  const evaluations = useEvaluations();
  const submissions = useSubmissions();
  const exams = useExams();
  const [tab, setTab] = useState<Tab>("all");
  const [detailId, setDetailId] = useState<number | null>(null);

  const examOfSubmission = useMemo(() => new Map((submissions.data ?? []).map((s) => [s.submissionId, s.examId])), [submissions.data]);
  const examTitle = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e.title ?? "Untitled"])), [exams.data]);

  const rows = useMemo<Row[] | undefined>(() => {
    if (!evaluations.data) return undefined;
    const evaluated: Row[] = evaluations.data.map((e) => ({ kind: "evaluated", key: `e${e.evaluationId}`, evaluationId: e.evaluationId, submissionId: e.submissionId, score: e.score, status: e.resultStatus, examId: e.submissionId != null ? examOfSubmission.get(e.submissionId) ?? null : null }));
    const evaluatedIds = new Set(evaluations.data.map((e) => e.submissionId));
    const pending: Row[] = (submissions.data ?? []).filter((s) => !evaluatedIds.has(s.submissionId)).map((s) => ({ kind: "pending", key: `s${s.submissionId}`, submissionId: s.submissionId, examId: s.examId }));
    return [...evaluated, ...pending];
  }, [evaluations.data, submissions.data, examOfSubmission]);

  const counts = useMemo(() => {
    const ev = evaluations.data ?? [];
    const pass = ev.filter((e) => e.resultStatus?.toUpperCase() === "PASS").length;
    const fail = ev.filter((e) => e.resultStatus?.toUpperCase() === "FAIL").length;
    const scores = ev.map((e) => e.score).filter((x): x is number => typeof x === "number");
    return {
      all: rows?.length ?? 0,
      PASS: pass,
      FAIL: fail,
      pending: (rows ?? []).filter((r) => r.kind === "pending").length,
      avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      passRate: ev.length ? (pass / ev.length) * 100 : null,
    };
  }, [evaluations.data, rows]);

  const filter = useMemo(
    () => (r: Row) => tab === "all" ? true : tab === "pending" ? r.kind === "pending" : r.kind === "evaluated" && r.status?.toUpperCase() === tab,
    [tab],
  );

  const table = useTableState<Row, SortKey>({
    rows,
    searchText: (r) => `${r.kind === "evaluated" ? r.evaluationId : ""} ${r.submissionId ?? ""} ${submissionLabel(r.submissionId)} ${examTitle.get(r.examId ?? -1) ?? ""}`,
    sorters: {
      evaluation: (r) => (r.kind === "evaluated" ? r.evaluationId : null),
      submission: (r) => r.submissionId,
      score: (r) => (r.kind === "evaluated" ? r.score : null),
    },
    initialSort: { key: "submission", dir: "desc" },
    filter,
  });

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: "All" },
    { id: "PASS", label: "Pass" },
    { id: "FAIL", label: "Fail" },
    { id: "pending", label: "Pending" },
  ];

  return (
    <>
      <PageHeader
        title="Evaluations"
        description="Results produced by the automated evaluation service."
        actions={<Button variant="secondary" onClick={() => { evaluations.refetch(); submissions.refetch(); }} loading={evaluations.isFetching && !evaluations.isLoading}><RefreshCw /> Refresh</Button>}
      />

      <KeyValueGrid
        className="mb-6"
        items={[
          { label: "Evaluations completed", value: evaluations.isLoading ? <Skeleton className="h-6 w-12" /> : evaluations.isError ? "—" : formatNumber(evaluations.data?.length) },
          { label: "Pass rate", value: evaluations.isLoading ? <Skeleton className="h-6 w-12" /> : counts.passRate == null ? "—" : `${formatNumber(counts.passRate, 1)}%`, hint: counts.passRate != null ? `${counts.PASS} pass · ${counts.FAIL} fail` : "No evaluations yet" },
          { label: "Average score", value: evaluations.isLoading ? <Skeleton className="h-6 w-12" /> : counts.avg == null ? "—" : formatNumber(counts.avg, 1), hint: "Raw score as stored" },
          { label: "Awaiting evaluation", value: submissions.isLoading ? <Skeleton className="h-6 w-12" /> : submissions.isError ? "—" : formatNumber(counts.pending), hint: "Submissions without a record" },
        ]}
      />

      <InlineNotice tone="info" icon={<Info />} className="mb-4">
        Evaluations are created automatically when a candidate submits. Administrators can't create them by hand. Right now the submission service sends a placeholder score of 85 for every submission, so these results don't yet reflect the candidates' answers.
      </InlineNotice>

      <Card className="overflow-hidden">
        <TableToolbar>
          <div role="tablist" aria-label="Filter by result" className="flex gap-1 rounded-lg bg-hover p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn("rounded-md px-3 py-1 text-[13px] font-medium transition-colors", tab === t.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink")}
              >
                {t.label} <span className="ml-1 text-xs text-subtle tabular">{counts[t.id]}</span>
              </button>
            ))}
          </div>
          <SearchInput value={table.query} onChange={table.setQuery} placeholder="Search evaluation, submission, exam" />
        </TableToolbar>

        {evaluations.isError ? (
          <ErrorState error={evaluations.error} onRetry={() => evaluations.refetch()} title="Evaluation service unavailable" />
        ) : rows && rows.length === 0 ? (
          <EmptyState icon={<ClipboardCheck />} title="No evaluations yet" description="Evaluation records are created when candidates submit examinations." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <SortableTH label="Evaluation" sortKey="evaluation" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Submission" sortKey="submission" sort={table.sort} onSort={table.toggleSort} />
                  <TH>Examination</TH>
                  <SortableTH label="Score" sortKey="score" sort={table.sort} onSort={table.toggleSort} />
                  <TH>Result</TH>
                  <TH className="w-24 text-right">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {evaluations.isLoading ? (
                  <TableSkeletonRows columns={6} />
                ) : (
                  table.pageRows.map((r) => (
                    <TR key={r.key}>
                      <TD>{r.kind === "evaluated" ? <IdChip>EV-{String(r.evaluationId).padStart(4, "0")}</IdChip> : <span className="text-xs text-subtle">Not created</span>}</TD>
                      <TD>
                        {r.submissionId != null ? (
                          <Link to={`/admin/submissions/${r.submissionId}`} className="font-medium hover:text-brand">{submissionLabel(r.submissionId)}</Link>
                        ) : (
                          "—"
                        )}
                      </TD>
                      <TD className="max-w-[240px]">
                        {submissions.isError ? (
                          <span className="text-xs text-muted">Unavailable</span>
                        ) : r.examId != null ? (
                          <>
                            <div className="truncate">{examTitle.get(r.examId) ?? "Unknown examination"}</div>
                            <div className="font-mono text-2xs text-muted">{examLabel(r.examId)}</div>
                          </>
                        ) : (
                          <span className="text-subtle">—</span>
                        )}
                      </TD>
                      <TD className="text-[15px] font-semibold tabular">{r.kind === "evaluated" ? formatNumber(r.score) : <span className="text-sm font-normal text-subtle">—</span>}</TD>
                      <TD>{r.kind === "evaluated" ? <ResultBadge status={r.status} /> : <EvaluationBadge state={{ kind: "pending" }} />}</TD>
                      <TD className="text-right">
                        {r.kind === "evaluated" ? (
                          <Button variant="ghost" size="sm" onClick={() => setDetailId(r.evaluationId)}><Eye /> View</Button>
                        ) : (
                          <Button variant="ghost" size="sm" onClick={() => navigate(`/admin/submissions/${r.submissionId}`)}>Inspect</Button>
                        )}
                      </TD>
                    </TR>
                  ))
                )}
              </TBody>
            </Table>
            {!evaluations.isLoading && table.total === 0 && <NoResults query={table.debouncedQuery} onClear={() => { table.setQuery(""); setTab("all"); }} />}
            <Pagination page={table.page} pageCount={table.pageCount} total={table.total} pageSize={table.pageSize} onPage={table.setPage} noun="records" />
          </>
        )}
      </Card>

      <EvaluationDetailDialog id={detailId} onClose={() => setDetailId(null)} />
    </>
  );
}
