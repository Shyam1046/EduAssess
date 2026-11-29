import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/Field";
import { InlineNotice } from "@/components/common/States";
import { examSchema, type ExamForm } from "@/schemas";
import { useCreateExam, useUpdateExam } from "@/hooks/queries";
import type { ExamDto } from "@/types/api";
import { examLabel } from "@/utils/format";

export function ExamFormDialog({ open, onOpenChange, exam, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; exam?: ExamDto | null; onSaved?: (exam: ExamDto) => void }) {
  const isEdit = !!exam;
  const create = useCreateExam();
  const update = useUpdateExam();
  const mutation = isEdit ? update : create;

  const form = useForm<ExamForm>({
    resolver: zodResolver(examSchema),
    defaultValues: { title: "", duration: 60, totalMarks: 100 },
  });
  const { register, handleSubmit, reset, formState: { errors } } = form;

  useEffect(() => {
    if (open) {
      reset(exam ? { title: exam.title ?? "", duration: exam.duration ?? 60, totalMarks: exam.totalMarks ?? 100 } : { title: "", duration: 60, totalMarks: 100 });
      create.reset();
      update.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exam?.examId]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = isEdit ? await update.mutateAsync({ id: exam!.examId, body: values }) : await create.mutateAsync(values);
      toast.success(isEdit ? "Examination updated" : "Examination created", { description: `${saved.title} · ${examLabel(saved.examId)}` });
      onOpenChange(false);
      onSaved?.(saved);
    } catch {
      /* error shown inline; inputs are preserved */
    }
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !mutation.isPending && onOpenChange(o)}>
      <DialogContent size="md">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit examination" : "Create examination"}</DialogTitle>
            <DialogDescription>
              {isEdit ? `Update the details for ${examLabel(exam!.examId)}. Existing questions and submissions are not affected.` : "Set up the examination. You'll add questions next."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4 pb-5">
            {mutation.isError && (
              <InlineNotice tone="danger" title={isEdit ? "Couldn't save changes" : "Couldn't create examination"}>
                {(mutation.error as Error).message}
              </InlineNotice>
            )}
            <Field id="exam-title" label="Examination title" error={errors.title?.message}>
              <Input id="exam-title" placeholder="e.g. Data Structures — Mid-Semester Assessment" autoFocus aria-invalid={!!errors.title} {...register("title")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="exam-duration" label="Duration (minutes)" error={errors.duration?.message} hint="Used for the candidate countdown.">
                <Input id="exam-duration" type="number" inputMode="numeric" min={1} step={1} aria-invalid={!!errors.duration} {...register("duration", { valueAsNumber: true })} />
              </Field>
              <Field id="exam-marks" label="Total marks" error={errors.totalMarks?.message} hint="Shown to candidates and on results.">
                <Input id="exam-marks" type="number" inputMode="numeric" min={1} step={1} aria-invalid={!!errors.totalMarks} {...register("totalMarks", { valueAsNumber: true })} />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button>
            <Button type="submit" loading={mutation.isPending}>{isEdit ? "Save changes" : "Create examination"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
