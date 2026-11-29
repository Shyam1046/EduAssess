import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, FileStack, Info, LibraryBig, Plus } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, InlineNotice, NoResults } from "@/components/common/States";
import { SearchInput } from "@/components/common/SearchInput";
import { QuestionCard } from "@/components/questions/QuestionCard";
import { QuestionEditorDialog } from "@/components/questions/QuestionEditorDialog";
import { useAdminQuestions, useExams, useQuestionStats } from "@/hooks/queries";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { QuestionDto } from "@/types/api";
import { cn } from "@/utils/cn";
import { examLabel, formatMinutes, formatNumber, pluralize } from "@/utils/format";
import { parseId } from "@/utils/params";

export default function QuestionBankPage() {
  const [params, setParams] = useSearchParams();
  const exams = useExams();
  const ids = useMemo(() => (exams.data ?? []).map((e) => e.examId), [exams.data]);
  const stats = useQuestionStats(ids, "admin");

  const requested = parseId(params.get("exam"));
  const selectedId = requested && exams.data?.some((e) => e.examId === requested) ? requested : exams.data?.[0]?.examId ?? null;
  const selected = exams.data?.find((e) => e.examId === selectedId) ?? null;

  useEffect(() => {
    if (selectedId && selectedId !== requested) setParams({ exam: String(selectedId) }, { replace: true });
  }, [selectedId, requested, setParams]);

  const questions = useAdminQuestions(selectedId);
  const [examFilter, setExamFilter] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebouncedValue(q, 200);
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewing, setViewing] = useState<{ q: QuestionDto; index: number } | null>(null);

  useEffect(() => setQ(""), [selectedId]);

  const filteredExams = useMemo(() => {
    const f = examFilter.trim().toLowerCase();
    return (exams.data ?? []).filter((e) => !f || `${e.title} ${examLabel(e.examId)}`.toLowerCase().includes(f));
  }, [exams.data, examFilter]);

  const indexed = useMemo(() => (questions.data ?? []).map((item, i) => ({ item, index: i + 1 })), [questions.data]);
  const visible = useMemo(() => {
    const term = dq.trim().toLowerCase();
    if (!term) return indexed;
    return indexed.filter(({ item }) => [item.questionText, item.optionA, item.optionB, item.optionC, item.optionD, `q-${item.questionId}`].some((t) => t?.toLowerCase().includes(term)));
  }, [indexed, dq]);

  const totalQuestions = useMemo(() => [...stats.values()].reduce((s, v) => s + (v.count ?? 0), 0), [stats]);
  const select = (id: number) => setParams({ exam: String(id) });

  if (exams.isError) return <Card><ErrorState error={exams.error} onRetry={() => exams.refetch()} /></Card>;

  return (
    <>
      <PageHeader
        title="Question Bank"
        description="Browse and author multiple-choice questions, organised by examination."
        actions={selected && <Button onClick={() => setEditorOpen(true)}><Plus /> Add question</Button>}
      />

      {exams.data && exams.data.length === 0 ? (
        <Card>
          <EmptyState icon={<FileStack />} title="Create an examination first" description="Questions belong to an examination. Create one, then come back to add questions." action={<Button asChild><Link to="/admin/exams">Go to examinations</Link></Button>} />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Exam selector — list on desktop, dropdown on mobile */}
          <div className="lg:hidden">
            <Select value={selectedId ? String(selectedId) : ""} onValueChange={(v) => select(Number(v))}>
              <SelectTrigger aria-label="Select examination"><SelectValue placeholder="Select examination" /></SelectTrigger>
              <SelectContent>
                {(exams.data ?? []).map((e) => (
                  <SelectItem key={e.examId} value={String(e.examId)}>{e.title} ({stats.get(e.examId)?.count ?? "…"})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Card className="hidden self-start overflow-hidden lg:block">
            <div className="border-b border-line p-3">
              <SearchInput value={examFilter} onChange={setExamFilter} placeholder="Filter examinations" className="sm:w-full" />
              <div className="mt-2.5 flex justify-between px-1 text-xs text-muted tabular">
                <span>{pluralize(exams.data?.length ?? 0, "examination")}</span>
                <span>{pluralize(totalQuestions, "question")}</span>
              </div>
            </div>
            <ul className="max-h-[calc(100dvh-280px)] overflow-y-auto p-1.5" aria-label="Examinations">
              {exams.isLoading
                ? Array.from({ length: 5 }).map((_, i) => <li key={i} className="p-2"><Skeleton className="h-10 w-full" /></li>)
                : filteredExams.map((e) => {
                    const s = stats.get(e.examId);
                    const active = e.examId === selectedId;
                    return (
                      <li key={e.examId}>
                        <button
                          onClick={() => select(e.examId)}
                          aria-current={active ? "true" : undefined}
                          className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors", active ? "bg-brand-soft" : "hover:bg-hover")}
                        >
                          <div className="min-w-0 flex-1">
                            <div className={cn("truncate text-[13.5px] font-medium", active ? "text-brand" : "text-ink")}>{e.title || "Untitled"}</div>
                            <div className="mt-0.5 font-mono text-2xs text-muted">{examLabel(e.examId)}</div>
                          </div>
                          <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium tabular", active ? "bg-brand text-white" : "bg-hover text-muted")}>{s?.isLoading ? "…" : s?.count ?? "—"}</span>
                        </button>
                      </li>
                    );
                  })}
              {!exams.isLoading && filteredExams.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No examinations match.</li>}
            </ul>
          </Card>

          {/* Questions */}
          <div className="min-w-0 space-y-4">
            {selected ? (
              <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-[15px] font-semibold">{selected.title}</h2>
                    <Link to={`/admin/exams/${selected.examId}`} className="text-muted hover:text-brand" aria-label="Open examination details"><ArrowUpRight className="size-4" /></Link>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted tabular">
                    <span>{examLabel(selected.examId)}</span>
                    <span>{formatMinutes(selected.duration)}</span>
                    <span>{formatNumber(selected.totalMarks)} total marks</span>
                    {questions.data && <span>Σ {formatNumber(questions.data.reduce((s, x) => s + (x.marks ?? 0), 0))} question marks</span>}
                  </div>
                </div>
                <SearchInput value={q} onChange={setQ} placeholder="Search questions & options" />
              </Card>
            ) : (
              <Skeleton className="h-20 w-full rounded-xl" />
            )}

            <InlineNotice tone="info" icon={<Info />}>
              The exam service can create and list questions only, so saved questions can't be edited or deleted yet. Check the preview before you save.
            </InlineNotice>

            {questions.isLoading || !selected ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)
            ) : questions.isError ? (
              <Card><ErrorState error={questions.error} onRetry={() => questions.refetch()} /></Card>
            ) : indexed.length === 0 ? (
              <Card>
                <EmptyState icon={<LibraryBig />} title="No questions in this examination" description="Add multiple-choice questions with four options and a correct answer." action={<Button onClick={() => setEditorOpen(true)}><Plus /> Add question</Button>} />
              </Card>
            ) : visible.length === 0 ? (
              <Card><NoResults query={dq} onClear={() => setQ("")} /></Card>
            ) : (
              <div className="grid gap-3">
                {dq && <p className="text-[13px] text-muted">{pluralize(visible.length, "question")} match “{dq}”</p>}
                {visible.map(({ item, index }) => (
                  <QuestionCard key={item.questionId} question={item} index={index} compact onOpen={() => setViewing({ q: item, index })} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selected && <QuestionEditorDialog open={editorOpen} onOpenChange={setEditorOpen} exam={selected} nextNumber={(questions.data?.length ?? 0) + 1} />}

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent size="lg">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle>Question {viewing.index}</DialogTitle>
                <DialogDescription>
                  {selected?.title} · Q-{viewing.q.questionId}
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="pb-5">
                <QuestionCard question={viewing.q} index={viewing.index} />
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <Badge tone="neutral">Correct answer: {viewing.q.correctAnswer ?? "—"}</Badge>
                  <Badge tone="neutral">{pluralize(viewing.q.marks ?? 0, "mark")}</Badge>
                  <Badge tone="neutral">Read-only: no update endpoint</Badge>
                </div>
              </DialogBody>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
