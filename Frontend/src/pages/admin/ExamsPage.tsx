import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, FileStack, LibraryBig, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState, ErrorState, NoResults } from "@/components/common/States";
import { Pagination, SortableTH, TableSkeletonRows, TableToolbar } from "@/components/common/DataTable";
import { SearchInput } from "@/components/common/SearchInput";
import { IdChip } from "@/components/common/IdChip";
import { ExamFormDialog } from "@/components/exams/ExamFormDialog";
import { DeleteExamDialog } from "@/components/exams/DeleteExamDialog";
import { useExams, useQuestionStats } from "@/hooks/queries";
import { useTableState } from "@/hooks/useTableState";
import type { ExamDto } from "@/types/api";
import { examLabel, formatMinutes, formatNumber } from "@/utils/format";

type SortKey = "id" | "title" | "duration" | "marks" | "questions";

export default function ExamsPage() {
  const navigate = useNavigate();
  const exams = useExams();
  const ids = useMemo(() => (exams.data ?? []).map((e) => e.examId), [exams.data]);
  const stats = useQuestionStats(ids, "admin");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExamDto | null>(null);
  const [deleting, setDeleting] = useState<ExamDto | null>(null);

  const table = useTableState<ExamDto, SortKey>({
    rows: exams.data,
    searchText: (e) => `${e.title ?? ""} ${e.examId} ${examLabel(e.examId)}`,
    sorters: {
      id: (e) => e.examId,
      title: (e) => e.title?.toLowerCase(),
      duration: (e) => e.duration,
      marks: (e) => e.totalMarks,
      questions: (e) => stats.get(e.examId)?.count,
    },
    initialSort: { key: "id", dir: "desc" },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (e: ExamDto) => {
    setEditing(e);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Examinations"
        description="Create examinations, set their duration and marks, and manage their question sets."
        actions={
          <Button onClick={openCreate}>
            <Plus /> New examination
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.query} onChange={table.setQuery} placeholder="Search by title or exam ID" />
          {exams.data && (
            <span className="text-[13px] text-muted tabular">
              {formatNumber(exams.data.length)} {exams.data.length === 1 ? "examination" : "examinations"}
            </span>
          )}
        </TableToolbar>

        {exams.isError ? (
          <ErrorState error={exams.error} onRetry={() => exams.refetch()} />
        ) : exams.data && exams.data.length === 0 ? (
          <EmptyState
            icon={<FileStack />}
            title="No examinations yet"
            description="Create your first examination, then add multiple-choice questions to it."
            action={
              <Button onClick={openCreate}>
                <Plus /> Create examination
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <SortableTH label="Exam ID" sortKey="id" sort={table.sort} onSort={table.toggleSort} className="w-28" />
                  <SortableTH label="Examination title" sortKey="title" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Duration" sortKey="duration" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Total marks" sortKey="marks" sort={table.sort} onSort={table.toggleSort} />
                  <SortableTH label="Questions" sortKey="questions" sort={table.sort} onSort={table.toggleSort} />
                  <TH className="w-12"><span className="sr-only">Actions</span></TH>
                </tr>
              </THead>
              <TBody>
                {exams.isLoading ? (
                  <TableSkeletonRows columns={6} />
                ) : (
                  table.pageRows.map((exam) => {
                    const s = stats.get(exam.examId);
                    const mismatch = s?.marks != null && s.count && exam.totalMarks != null && s.marks !== exam.totalMarks;
                    return (
                      <TR key={exam.examId} className="cursor-pointer" onClick={() => navigate(`/admin/exams/${exam.examId}`)}>
                        <TD><IdChip>{examLabel(exam.examId)}</IdChip></TD>
                        <TD className="max-w-[360px]">
                          <Link to={`/admin/exams/${exam.examId}`} onClick={(e) => e.stopPropagation()} className="block truncate font-medium text-ink hover:text-brand">
                            {exam.title || <span className="italic text-subtle">Untitled</span>}
                          </Link>
                        </TD>
                        <TD className="whitespace-nowrap tabular text-muted">{formatMinutes(exam.duration)}</TD>
                        <TD className="tabular">
                          {formatNumber(exam.totalMarks)}
                          {mismatch ? (
                            <Tooltip content={`Questions add up to ${s!.marks} marks, but the exam's total marks is set to ${exam.totalMarks}.`}>
                              <span className="ml-2 inline-flex cursor-help rounded bg-warning-soft px-1.5 py-0.5 text-2xs font-medium text-warning-ink">Σ {s!.marks}</span>
                            </Tooltip>
                          ) : null}
                        </TD>
                        <TD className="tabular">
                          {s?.isLoading ? <Skeleton className="h-4 w-8" /> : s?.isError ? <span className="text-xs text-muted">Unavailable</span> : s?.count === 0 ? <span className="text-xs font-medium text-warning-ink">None yet</span> : formatNumber(s?.count)}
                        </TD>
                        <TD onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${exam.title}`}>
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              <DropdownMenuItem onSelect={() => navigate(`/admin/exams/${exam.examId}`)}><Eye /> View details</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => navigate(`/admin/question-bank?exam=${exam.examId}`)}><LibraryBig /> Manage questions</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openEdit(exam)}><Pencil /> Edit details</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem destructive onSelect={() => setDeleting(exam)}><Trash2 /> Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TD>
                      </TR>
                    );
                  })
                )}
              </TBody>
            </Table>
            {!exams.isLoading && table.total === 0 && <NoResults query={table.debouncedQuery} onClear={() => table.setQuery("")} />}
            <Pagination page={table.page} pageCount={table.pageCount} total={table.total} pageSize={table.pageSize} onPage={table.setPage} noun="examinations" />
          </>
        )}
      </Card>

      <ExamFormDialog open={formOpen} onOpenChange={setFormOpen} exam={editing} onSaved={(e) => !editing && navigate(`/admin/exams/${e.examId}`)} />
      <DeleteExamDialog exam={deleting} onOpenChange={(o) => !o && setDeleting(null)} />
    </>
  );
}
