import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Code2, Info, MinusCircle, XCircle } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, InlineNotice } from "@/components/common/States";
import { KeyValueGrid } from "@/components/common/KeyValue";
import { IdChip } from "@/components/common/IdChip";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { useAdminQuestions, useExam, useSubmission } from "@/hooks/queries";
import { queryKeys } from "@/lib/queryClient";
import { evaluationService, toEvaluationState } from "@/services/evaluations/evaluationService";
import { isApiError } from "@/services/api/errors";
import { OPTION_KEYS, type OptionKey, type QuestionDto } from "@/types/api";
import { parseAnswers } from "@/utils/answers";
import { cn } from "@/utils/cn";
import { examLabel, formatDateTime, formatNumber, submissionLabel } from "@/utils/format";
import { parseId } from "@/utils/params";

function optionText(q: QuestionDto, k: OptionKey | undefined) {
  if (!k) return null;
  return ({ A: q.optionA, B: q.optionB, C: q.optionC, D: q.optionD } as const)[k];
}

export default function SubmissionDetailPage() {
  const id = parseId(useParams().submissionId);
  const submission = useSubmission(id);
  const examId = submission.data?.examId ?? null;
  const exam = useExam(examId);
  const questions = useAdminQuestions(examId);
  const evaluation = useQuery({
    queryKey: queryKeys.evaluationForSubmission(id ?? -1),
    queryFn: ({ signal }) => evaluationService.forSubmission(id!, signal),
    enabled: id != null,
  });
  const [showRaw, setShowRaw] = useState(false);

  const parsed = useMemo(() => parseAnswers(submission.data?.answers), [submission.data?.answers]);

  const review = useMemo(() => {
    if (!questions.data || !parsed.ok) return null;
    let correct = 0, wrong = 0, skipped = 0, earned = 0, possible = 0;
    const rows = questions.data.map((q, i) => {
      const given = parsed.answers[q.questionId];
      const key = q.correctAnswer?.trim().toUpperCase() as OptionKey | undefined;
      const marks = q.marks ?? 0;
      possible += marks;
      const outcome: "correct" | "wrong" | "skipped" = !given ? "skipped" : given === key ? "correct" : "wrong";
      if (outcome === "correct") { correct++; earned += marks; } else if (outcome === "wrong") wrong++; else skipped++;
      return { q, index: i + 1, given, key, outcome, marks };
    });
    const unknownIds = Object.keys(parsed.answers).map(Number).filter((qid) => !questions.data!.some((q) => q.questionId === qid));
    return { rows, correct, wrong, skipped, earned, possible, unknownIds };
  }, [questions.data, parsed]);

  if (id == null) return <ErrorState title="Invalid submission ID" error={new Error("The submission ID in the address isn't valid.")} />;
  if (submission.isError) {
    const notFound = isApiError(submission.error, "not_found", "server");
    return (
      <Card>
        <ErrorState title={notFound ? "Submission not found" : undefined} error={notFound ? new Error(`${submissionLabel(id)} doesn't exist. (The submission service reports missing records as a server error.)`) : submission.error} onRetry={() => submission.refetch()} />
        <div className="flex justify-center pb-10"><Button variant="secondary" asChild><Link to="/admin/submissions"><ArrowLeft /> All submissions</Link></Button></div>
      </Card>
    );
  }

  const s = submission.data;
  const evalState = evaluation.isLoading ? ({ kind: "loading" } as const) : evaluation.isError ? ({ kind: "error", message: (evaluation.error as Error).message } as const) : toEvaluationState(evaluation.data);

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/admin/submissions" className="inline-flex items-center gap-1 hover:text-ink"><ArrowLeft className="size-3.5" /> Submissions</Link>}
        title={s ? <span className="flex items-center gap-3">{submissionLabel(s.submissionId)} <EvaluationBadge state={evalState} /></span> : <Skeleton className="h-8 w-48" />}
        description={s ? <>Submitted {formatDateTime(s.submittedAt)}{exam.data && <> for <Link to={`/admin/exams/${exam.data.examId}`} className="font-medium text-ink hover:text-brand">{exam.data.title}</Link></>}</> : undefined}
      />

      <KeyValueGrid
        items={[
          { label: "Student ID", value: s ? <span className="font-mono">{s.studentId ?? "—"}</span> : <Skeleton className="h-6 w-20" /> },
          { label: "Examination", value: s ? <IdChip className="text-sm">{examLabel(s.examId)}</IdChip> : <Skeleton className="h-6 w-20" />, hint: exam.data?.title ?? (exam.isError ? "Examination record not found" : undefined) },
          { label: "Official score", value: evalState.kind === "evaluated" ? formatNumber(evalState.score) : evalState.kind === "loading" ? <Skeleton className="h-6 w-12" /> : "—", hint: evalState.kind === "evaluated" ? `Evaluation #${evalState.evaluationId} · ${evalState.raw}` : evalState.kind === "pending" ? "No evaluation record yet" : undefined },
          { label: "Answers recorded", value: parsed.ok ? formatNumber(Object.keys(parsed.answers).length) : "—", hint: parsed.ok ? (parsed.version ? `Format v${parsed.version}` : "No format version") : "Not in a recognised format" },
        ]}
      />

      <Card className="mt-6">
        <CardHeader>
          <div>
            <CardTitle>Answer review</CardTitle>
            <CardDescription>The candidate's answers checked against the current question bank.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setShowRaw((v) => !v)} aria-pressed={showRaw}><Code2 /> {showRaw ? "Hide" : "Show"} raw payload</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showRaw && (
            <pre className="max-h-64 overflow-auto rounded-lg border border-line bg-navy-950 p-4 font-mono text-xs leading-relaxed text-blue-100">{s?.answers ?? "null"}</pre>
          )}

          <InlineNotice tone="info" icon={<Info />}>
            This tally checks the candidate's saved answers against the current question bank and matches the automated evaluation service grading.
          </InlineNotice>

          {!parsed.ok ? (
            <InlineNotice tone="warning">These answers aren't in the format this app writes, so they can't be reviewed question by question. Use the raw payload view instead.</InlineNotice>
          ) : questions.isLoading || submission.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : questions.isError ? (
            <ErrorState compact error={questions.error} onRetry={() => questions.refetch()} />
          ) : review && review.rows.length === 0 ? (
            <p className="text-sm text-muted">This examination has no questions to compare against.</p>
          ) : review ? (
            <>
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  { label: "Correct", value: review.correct, cls: "text-success" },
                  { label: "Incorrect", value: review.wrong, cls: "text-danger" },
                  { label: "Unanswered", value: review.skipped, cls: "text-muted" },
                  { label: "Marks (computed)", value: `${review.earned} / ${review.possible}`, cls: "text-ink" },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-line px-4 py-3">
                    <div className="text-xs text-muted">{m.label}</div>
                    <div className={cn("mt-0.5 text-xl font-semibold tabular", m.cls)}>{m.value}</div>
                  </div>
                ))}
              </div>
              {review.unknownIds.length > 0 && (
                <InlineNotice tone="warning">{review.unknownIds.length} recorded answer(s) refer to questions that are no longer in this examination.</InlineNotice>
              )}
              <ol className="divide-y divide-line rounded-lg border border-line">
                {review.rows.map((r) => (
                  <li key={r.q.questionId} className="flex gap-3 p-4">
                    <span className="mt-0.5 shrink-0">
                      {r.outcome === "correct" ? <CheckCircle2 className="size-5 text-success" aria-label="Correct" /> : r.outcome === "wrong" ? <XCircle className="size-5 text-danger" aria-label="Incorrect" /> : <MinusCircle className="size-5 text-subtle" aria-label="Unanswered" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="whitespace-pre-wrap break-words text-sm font-medium"><span className="mr-1.5 text-muted tabular">{r.index}.</span>{r.q.questionText}</p>
                        <Badge tone="neutral" className="shrink-0">{r.marks} mk</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                        <span className="text-muted">Answered: <span className={cn("font-medium", r.outcome === "correct" ? "text-success" : r.outcome === "wrong" ? "text-danger" : "text-subtle")}>{r.given ? `${r.given}. ${optionText(r.q, r.given) ?? ""}` : "No answer"}</span></span>
                        {r.outcome !== "correct" && <span className="text-muted">Correct: <span className="font-medium text-ink">{r.key && OPTION_KEYS.includes(r.key) ? `${r.key}. ${optionText(r.q, r.key) ?? ""}` : r.q.correctAnswer ?? "—"}</span></span>}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
