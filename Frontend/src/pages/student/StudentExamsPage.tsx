import { useMemo, useState } from "react";
import { BookOpenCheck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { SearchInput } from "@/components/common/SearchInput";
import { EmptyState, ErrorState, NoResults } from "@/components/common/States";
import { CandidateExamCard, CandidateExamCardSkeleton } from "@/components/exams/CandidateExamCard";
import { useCandidateExams } from "@/hooks/useCandidateExams";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/utils/cn";
import { examLabel } from "@/utils/format";

type Filter = "all" | "not-attempted" | "in-progress" | "submitted";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "not-attempted", label: "Not attempted" },
  { id: "in-progress", label: "In progress" },
  { id: "submitted", label: "Submitted" },
];

export default function StudentExamsPage() {
  const { exams, stats, statusOf } = useCandidateExams();
  const [query, setQuery] = useState("");
  const dq = useDebouncedValue(query, 200);
  const [filter, setFilter] = useState<Filter>("all");

  const visible = useMemo(() => {
    const q = dq.trim().toLowerCase();
    return (exams.data ?? []).filter((e) => {
      if (q && !`${e.title} ${examLabel(e.examId)}`.toLowerCase().includes(q)) return false;
      if (filter === "all") return true;
      const s = statusOf(e.examId).kind;
      return filter === "not-attempted" ? s === "not-attempted" || s === "not-ready" : s === filter;
    });
  }, [exams.data, dq, filter, statusOf]);

  return (
    <>
      <PageHeader title="Available Examinations" description="Choose an examination to read its instructions and begin." />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Filter examinations" className="flex gap-1 overflow-x-auto rounded-lg bg-hover p-1">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)} className={cn("whitespace-nowrap rounded-md px-3 py-1 text-[13px] font-medium transition-colors", filter === f.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink")}>
              {f.label}
            </button>
          ))}
        </div>
        <SearchInput value={query} onChange={setQuery} placeholder="Search examinations" />
      </div>

      {exams.isError ? (
        <Card><ErrorState error={exams.error} onRetry={() => exams.refetch()} /></Card>
      ) : exams.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <CandidateExamCardSkeleton key={i} />)}</div>
      ) : exams.data!.length === 0 ? (
        <Card><EmptyState icon={<BookOpenCheck />} title="No examinations are available at the moment." description="When your institution publishes an examination, it will appear here." /></Card>
      ) : visible.length === 0 ? (
        <Card><NoResults query={dq} onClear={() => { setQuery(""); setFilter("all"); }} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((e) => {
            const s = stats.get(e.examId);
            return <CandidateExamCard key={e.examId} exam={e} questionCount={s?.count ?? null} questionsLoading={s?.isLoading} status={statusOf(e.examId)} />;
          })}
        </div>
      )}
    </>
  );
}
