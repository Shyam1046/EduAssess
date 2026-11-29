import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardList, LibraryBig, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState, ErrorState, InlineNotice } from "@/components/common/States";
import { KeyValueGrid } from "@/components/common/KeyValue";
import { IdChip } from "@/components/common/IdChip";
import { EvaluationBadge } from "@/components/common/StatusBadge";
import { QuestionCard } from "@/components/questions/QuestionCard";
import { QuestionEditorDialog } from "@/components/questions/QuestionEditorDialog";
import { ExamFormDialog } from "@/components/exams/ExamFormDialog";
import { DeleteExamDialog } from "@/components/exams/DeleteExamDialog";
import { evaluationStateFrom, useAdminQuestions, useEvaluationIndex, useExam, useExamSubmissions } from "@/hooks/queries";
import { isApiError } from "@/services/api/errors";
import { examLabel, formatDateTime, formatMinutes, formatNumber, submissionLabel } from "@/utils/format";
import { parseId } from "@/utils/params";

export default function ExamDetailPage() {
  const examId = parseId(useParams().examId);
  const navigate = useNavigate();
  const exam = useExam(examId);
  const questions = useAdminQuestions(examId);
  const submissions = useExamSubmissions(examId);
  const evals = useEvaluationIndex();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (examId == null) return <ErrorState title="Invalid examination ID" error={new Error("The examination ID in the address isn't valid.")} />;

  if (exam.isError) {
    // exam-service throws RuntimeException("Exam not found") → HTTP 500, so a 500 on a single-exam GET usually means "doesn't exist".
    const notFound = isApiError(exam.error, "not_found", "server");
    return (
      <Card>
        <ErrorState
          title={notFound ? "Examination not found" : undefined}
          error={notFound ? new Error(`${examLabel(examId)} doesn't exist or may have been deleted. (The exam service reports missing records as a server error.)`) : exam.error}
          onRetry={() => exam.refetch()}
        />
        <div className="flex justify-center pb-10">
          <Button variant="secondary" asChild><Link to="/admin/exams"><ArrowLeft /> All examinations</Link></Button>
        </div>
      </Card>
    );
  }

  const e = exam.data;
  const qList = questions.data ?? [];
  const sumMarks = qList.reduce((s, q) => s + (q.marks ?? 0), 0);
  const mismatch = e && questions.data && qList.length > 0 && e.totalMarks != null && sumMarks !== e.totalMarks;

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/admin/exams" className="inline-flex items-center gap-1 hover:text-ink"><ArrowLeft className="size-3.5" /> Examinations</Link>}
        title={e ? e.title || "Untitled examination" : <Skeleton className="h-8 w-72" />}
        description={e ? <span className="inline-flex items-center gap-2"><IdChip>{examLabel(e.examId)}</IdChip> Multiple-choice examination</span> : undefined}
        actions={
          e && (
            <>
              <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil /> Edit</Button>
              <Button variant="danger-outline" onClick={() => setDeleteOpen(true)}><Trash2 /> Delete</Button>
              <Button onClick={() => setEditorOpen(true)}><Plus /> Add question</Button>
            </>
          )
        }
      />

      <KeyValueGrid
        items={[
          { label: "Duration", value: e ? formatMinutes(e.duration) : <Skeleton className="h-6 w-16" /> },
          { label: "Total marks", value: e ? formatNumber(e.totalMarks) : <Skeleton className="h-6 w-16" /> },
          { label: "Questions", value: questions.isLoading ? <Skeleton className="h-6 w-10" /> : questions.isError ? "—" : formatNumber(qList.length), hint: questions.data ? `${formatNumber(sumMarks)} marks across questions` : undefined },
          { label: "Submissions", value: submissions.isLoading ? <Skeleton className="h-6 w-10" /> : submissions.isError ? "—" : formatNumber(submissions.data?.length) },
        ]}
      />

      {mismatch && (
        <InlineNotice tone="warning" icon={<TriangleAlert />} className="mt-4" title="Marks don't add up">
          The questions total {formatNumber(sumMarks)} marks, but this examination's total marks is {formatNumber(e!.totalMarks)}. Candidates see the exam's total marks.
        </InlineNotice>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Question set</CardTitle>
              <CardDescription>Correct answers are highlighted. They're only visible in the administrator workspace.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild><Link to={`/admin/question-bank?exam=${examId}`}><LibraryBig /> Question bank</Link></Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {questions.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)
            ) : questions.isError ? (
              <ErrorState compact error={questions.error} onRetry={() => questions.refetch()} />
            ) : qList.length === 0 ? (
              <EmptyState compact icon={<LibraryBig />} title="No questions yet" description="Candidates can't take this examination until it has questions." action={<Button size="sm" onClick={() => setEditorOpen(true)}><Plus /> Add first question</Button>} />
            ) : (
              qList.map((q, i) => <QuestionCard key={q.questionId} question={q} index={i + 1} />)
            )}
          </CardContent>
        </Card>

        <Card className="self-start overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Submissions</CardTitle>
              <CardDescription>Latest candidate submissions for this examination</CardDescription>
            </div>
          </CardHeader>
          {submissions.isError ? (
            <ErrorState compact error={submissions.error} onRetry={() => submissions.refetch()} />
          ) : submissions.data && submissions.data.length === 0 ? (
            <EmptyState compact icon={<ClipboardList />} title="No submissions yet" description="Candidate submissions for this examination will appear here." />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Submission</TH>
                  <TH>Student</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {submissions.isLoading
                  ? Array.from({ length: 3 }).map((_, i) => (
                      <TR key={i}><TD colSpan={3}><Skeleton className="h-4 w-full" /></TD></TR>
                    ))
                  : submissions.data!.slice(0, 12).map((s) => (
                      <TR key={s.submissionId} className="cursor-pointer" onClick={() => navigate(`/admin/submissions/${s.submissionId}`)}>
                        <TD>
                          <div className="font-medium">{submissionLabel(s.submissionId)}</div>
                          <div className="text-xs text-muted">{formatDateTime(s.submittedAt)}</div>
                        </TD>
                        <TD className="font-mono text-xs tabular">{s.studentId ?? "—"}</TD>
                        <TD><EvaluationBadge state={evaluationStateFrom(evals.index, s.submissionId, { isLoading: evals.isLoading, isError: evals.isError })} /></TD>
                      </TR>
                    ))}
              </TBody>
            </Table>
          )}
          {submissions.data && submissions.data.length > 12 && (
            <div className="border-t border-line px-5 py-3 text-right">
              <Button variant="link" size="sm" asChild><Link to={`/admin/submissions?exam=${examId}`}>View all {submissions.data.length} submissions</Link></Button>
            </div>
          )}
        </Card>
      </div>

      {e && (
        <>
          <QuestionEditorDialog open={editorOpen} onOpenChange={setEditorOpen} exam={e} nextNumber={qList.length + 1} />
          <ExamFormDialog open={editOpen} onOpenChange={setEditOpen} exam={e} />
          <DeleteExamDialog exam={deleteOpen ? e : null} onOpenChange={setDeleteOpen} onDeleted={() => navigate("/admin/exams", { replace: true })} />
        </>
      )}
    </>
  );
}
