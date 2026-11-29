import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { InlineNotice } from "@/components/common/States";
import { useDeleteExam } from "@/hooks/queries";
import type { ExamDto } from "@/types/api";
import { examLabel } from "@/utils/format";

export function DeleteExamDialog({ exam, onOpenChange, onDeleted }: { exam: ExamDto | null; onOpenChange: (o: boolean) => void; onDeleted?: () => void }) {
  const del = useDeleteExam();
  return (
    <ConfirmDialog
      open={!!exam}
      onOpenChange={(o) => {
        if (!o) del.reset();
        onOpenChange(o);
      }}
      title={`Delete “${exam?.title ?? "examination"}”?`}
      description={
        <>
          This permanently removes <span className="font-medium text-ink">{examLabel(exam?.examId)}</span>. This can't be undone.
        </>
      }
      confirmLabel="Delete examination"
      loading={del.isPending}
      onConfirm={async () => {
        if (!exam) return;
        try {
          await del.mutateAsync(exam.examId);
          toast.success("Examination deleted", { description: exam.title ?? undefined });
          onOpenChange(false);
          onDeleted?.();
        } catch {
          /* shown inline */
        }
      }}
    >
      <InlineNotice tone="warning" className="mt-4 text-[13px]">
        The exam service deletes only the examination record. Its questions and any submissions stay in their databases and will no longer be linked to a visible exam.
      </InlineNotice>
      {del.isError && (
        <InlineNotice tone="danger" className="mt-3 text-[13px]">
          {(del.error as Error).message}
        </InlineNotice>
      )}
    </ConfirmDialog>
  );
}
