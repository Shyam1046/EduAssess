import { useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, ClipboardList, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, InlineNotice, NoResults } from "@/components/common/States";
import { Pagination, SortableTH, TableSkeletonRows, TableToolbar } from "@/components/common/DataTable";
import { SearchInput } from "@/components/common/SearchInput";
import { IdChip } from "@/components/common/IdChip";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { evaluationStateFrom, useEvaluationIndex, useExamSubmissions, useExams, useSubmissions } from "@/hooks/queries";
import { useTableState } from "@/hooks/useTableState";
import type { SubmissionDto } from "@/types/api";
import type { EvaluationState } from "@/types/domain";
import { examLabel, formatDateTime, formatNumber, formatRelative, parseServerDate, submissionLabel } from "@/utils/format";
import { parseId } from "@/utils/params";

type SortKey = "id" | "exam" | "student" | "submitted" | "score";
type StatusFilter = "all" | "PASS" | "FAIL" | "pending";

export default function SubmissionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const examFilter = parseId(params.get("exam"));
  const status = (params.get("status") as StatusFilter) || "all";

  const exams = useExams();
  // With an exam selected, use the dedicated endpoint instead of filtering the full list client-side.
  const all = useSubmissions(examFilter == null);
  const byExam = useExamSubmissions(examFilter);
  const source = examFilter == null ? all : byExam;
  const evals = useEvaluationIndex();

  const examTitle = useMemo(() => new Map((exams.data ?? []).map((e) => [e.examId, e.title ?? "Untitled"])), [exams.data]);
  const stateOf = useCallback(
    (s: SubmissionDto): EvaluationState => evaluationStateFrom(evals.index, s.submissionId, { isLoading: evals.isLoading, isError: evals.isError, errorMessage: (evals.error as Error | null)?.message }),
    [evals.index, evals.isLoading, evals.isError, evals.error],
  );

  const statusFilter = useCallback(
    (s: SubmissionDto) => {
      if (status === "all") return true;
      const st = stateOf(s);
      if (status === "pending") return st.kind === "pending";
      return st.kind === "evaluated" && st.result === status;
    },
    [status, stateOf],
  );

  const table = useTableState<SubmissionDto, SortKey>({
    rows: source.data,
    searchText: (s) => `${s.submissionId} ${submissionLabel(s.submissionId)} ${s.studentId ?? ""} ${examLabel(s.examId)} ${examTitle.get(s.examId ?? -1) ?? ""}`,
    sorters: {
      id: (s) => s.submissionId,
      exam: (s) => s.examId,
      student: (s) => s.studentId,
      submitted: (s) => parseServerDate(s.submittedAt)?.getTime(),
      score: (s) => evals.index.get(s.submissionId)?.score,
    },
    initialSort: { key: "id", dir: "desc" },
    filter: statusFilter,
  });

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value == null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Submissions"
        description="Monitor candidate submissions and their evaluation status."
        actions={
          <Button variant="secondary" onClick={() => { source.refetch(); evals.refetch(); }} loading={source.isFetching && !source.isLoading}>
            <RefreshCw /> Refresh
          </Button>
        }
      />

      {evals.isError && (
        <InlineNotice tone="warning" className="mb-4" title="Evaluation service unavailable">
          Submissions are listed, but evaluation status and scores couldn't be loaded: {(evals.error as Error).message}
        </InlineNotice>
      )}

      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.query} onChange={table.setQuery} placeholder="Search submission, student or exam" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={examFilter ? String(examFilter) : "all"} onValueChange={(v) => setParam("exam", v === "all" ? null : v)}>
              <SelectTrigger className="sm:w-56" aria-label="Filter by examination"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All examinations</SelectItem>
                {(exams.data ?? []).map((e) => (
                  <SelectItem key={e.examId} value={String(e.examId)}>{e.title} · {examLabel(e.examId)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setParam("status", v === "all" ? null : v)}>
              <SelectTrigger className="sm:w-40" aria-label="Filter by evaluation status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                <SelectItem value="PASS">Pass</SelectItem>
                <SelectItem value="FAIL">Fail</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </TableToolbar>

        {source.isError ? (
          <ErrorState error={source.error} onRetry={() => source.refetch()} />
        ) : source.data && source.data.length === 0 ? (
          <EmptyState icon={<ClipboardList />} title={examFilter ? "No submissions for this examination" : "No submissions yet"} description="Submissions appear here as soon as candidates submit an examination." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <SortableTH label="Submission" sortKey="id" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Examination" sortKey="exam" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Student ID" sortKey="student" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Submitted" sortKey="submitted" sort={table.sort} onSort={table.toggleSort} />
                  <TH>Evaluation</TH>
                  <SortableTH label="Score" sortKey="score" sort={table.sort} onSort={table.toggleSort} />
                  <TH className="w-10"><span className="sr-only">Open</span></TH>
                </tr>
              </THead>
              <TBody>
                {source.isLoading ? (
                  <TableSkeletonRows columns={7} />
                ) : (
                  table.pageRows.map((s) => {
                    const st = stateOf(s);
                    return (
                      <TR key={s.submissionId} className="cursor-pointer" onClick={() => navigate(`/admin/submissions/${s.submissionId}`)}>
                        <TD><IdChip>{submissionLabel(s.submissionId)}</IdChip></TD>
                        <TD className="max-w-[260px]">
                          <div className="truncate font-medium">{examTitle.get(s.examId ?? -1) ?? <span className="text-muted">Unknown examination</span>}</div>
                          <div className="font-mono text-2xs text-muted">{examLabel(s.examId)}</div>
                        </TD>
                        <TD className="font-mono text-[13px] tabular">{s.studentId ?? "—"}</TD>
                        <TD>
                          <div className="text-[13px]">{formatDateTime(s.submittedAt)}</div>
                          <div className="text-2xs text-muted">{formatRelative(s.submittedAt)}</div>
                        </TD>
                        <TD><EvaluationBadge state={st} /></TD>
                        <TD className="font-semibold tabular">{st.kind === "evaluated" ? formatNumber(st.score) : <span className="font-normal text-subtle">—</span>}</TD>
                        <TD><ChevronRight className="size-4 text-subtle" /></TD>
                      </TR>
                    );
                  })
                )}
              </TBody>
            </Table>
            {!source.isLoading && table.total === 0 && <NoResults query={table.debouncedQuery} onClear={() => { table.setQuery(""); setParams({}, { replace: true }); }} />}
            <Pagination page={table.page} pageCount={table.pageCount} total={table.total} pageSize={table.pageSize} onPage={table.setPage} noun="submissions" />
          </>
        )}
      </Card>
      <p className="mt-3 text-xs text-muted">Times are shown as recorded by the submission service, which doesn't store a timezone. Candidates are identified by numeric student ID because the backend doesn't store names.</p>
    </>
  );
}
