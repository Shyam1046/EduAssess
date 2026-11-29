import { memo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Clock, FileQuestion, Play, RotateCcw, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ExamDto } from "@/types/api";
import { examLabel, formatMinutes, formatNumber, pluralize } from "@/utils/format";

export type CandidateExamStatus = { kind: "in-progress"; answered: number; total: number } | { kind: "submitted"; times: number } | { kind: "not-attempted" } | { kind: "not-ready" };

export function statusBadge(s: CandidateExamStatus) {
  switch (s.kind) {
    case "in-progress":
      return <Badge tone="brand" dot>In progress</Badge>;
    case "submitted":
      return <Badge tone="success"><Trophy className="size-3" /> Submitted{s.times > 1 ? ` ×${s.times}` : ""}</Badge>;
    case "not-ready":
      return <Badge tone="neutral">No questions yet</Badge>;
    default:
      return <Badge tone="neutral">Not attempted</Badge>;
  }
}

export const CandidateExamCard = memo(function CandidateExamCard({ exam, questionCount, questionsLoading, status }: { exam: ExamDto; questionCount: number | null; questionsLoading?: boolean; status: CandidateExamStatus }) {
  const to = status.kind === "in-progress" ? `/student/exams/${exam.examId}/attempt` : `/student/exams/${exam.examId}/instructions`;
  return (
    <motion.article layout="position" whileHover={{ y: -2 }} transition={{ duration: 0.15 }} className="group flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-2xs font-medium text-muted">{examLabel(exam.examId)}</span>
        {statusBadge(status)}
      </div>
      <h3 className="mt-3 line-clamp-2 min-h-[2.75rem] text-[15.5px] font-semibold leading-snug tracking-tight text-ink">{exam.title || "Untitled examination"}</h3>
      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-canvas p-3 text-center">
        <div>
          <dt className="flex items-center justify-center gap-1 text-2xs text-muted"><Clock className="size-3" /> Duration</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular">{formatMinutes(exam.duration)}</dd>
        </div>
        <div>
          <dt className="flex items-center justify-center gap-1 text-2xs text-muted"><FileQuestion className="size-3" /> Questions</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular">{questionsLoading ? <Skeleton className="mx-auto h-4 w-6" /> : formatNumber(questionCount)}</dd>
        </div>
        <div>
          <dt className="text-2xs text-muted">Marks</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular">{formatNumber(exam.totalMarks)}</dd>
        </div>
      </dl>
      {status.kind === "in-progress" && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-2xs text-muted"><span>Progress</span><span className="tabular">{status.answered}/{status.total}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-hover"><div className="h-full rounded-full bg-brand" style={{ width: `${status.total ? (status.answered / status.total) * 100 : 0}%` }} /></div>
        </div>
      )}
      <div className="mt-auto pt-4">
        <Button asChild className="w-full" variant={status.kind === "in-progress" ? "primary" : status.kind === "not-ready" ? "secondary" : "navy"} disabled={status.kind === "not-ready"}>
          {status.kind === "not-ready" ? (
            <span aria-disabled className="pointer-events-none opacity-60">Not available yet</span>
          ) : (
            <Link to={to}>
              {status.kind === "in-progress" ? <><RotateCcw /> Resume examination</> : status.kind === "submitted" ? <>View instructions <ArrowRight /></> : <><Play /> Start examination</>}
            </Link>
          )}
        </Button>
        {status.kind === "submitted" && <p className="mt-2 text-center text-2xs text-muted">{pluralize(status.times, "submission")} recorded</p>}
      </div>
    </motion.article>
  );
});

export function CandidateExamCardSkeleton() {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex justify-between"><Skeleton className="h-3 w-12" /><Skeleton className="h-5 w-20 rounded-full" /></div>
      <Skeleton className="mt-4 h-5 w-4/5" />
      <Skeleton className="mt-2 h-5 w-2/5" />
      <Skeleton className="mt-5 h-14 w-full" />
      <Skeleton className="mt-5 h-9 w-full" />
    </div>
  );
}
