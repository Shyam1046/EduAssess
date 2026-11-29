import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Eye, Info } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/forms/Field";
import { InlineNotice } from "@/components/common/States";
import { OptionList } from "@/components/examination/OptionList";
import { questionSchema, type QuestionForm } from "@/schemas";
import { useCreateQuestion } from "@/hooks/queries";
import { OPTION_KEYS, type ExamDto, type OptionKey } from "@/types/api";
import { cn } from "@/utils/cn";
import { examLabel, pluralize } from "@/utils/format";

const EMPTY: QuestionForm = { questionText: "", optionA: "", optionB: "", optionC: "", optionD: "", correctAnswer: undefined as unknown as OptionKey, marks: 1 };

export function QuestionEditorDialog({ open, onOpenChange, exam, nextNumber }: { open: boolean; onOpenChange: (o: boolean) => void; exam: ExamDto; nextNumber: number }) {
  const create = useCreateQuestion(exam.examId);
  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm<QuestionForm>({ resolver: zodResolver(questionSchema), defaultValues: EMPTY });
  const values = useWatch({ control });

  useEffect(() => {
    if (open) {
      reset(EMPTY);
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = (addAnother: boolean) =>
    handleSubmit(async (v) => {
      try {
        await create.mutateAsync(v);
        toast.success(`Question ${nextNumber} added`, { description: `${exam.title} · ${pluralize(v.marks, "mark")}` });
        if (addAnother) {
          reset(EMPTY);
          create.reset();
        } else onOpenChange(false);
      } catch {
        /* inline error; form values preserved */
      }
    })();

  return (
    <Dialog open={open} onOpenChange={(o) => !create.isPending && onOpenChange(o)}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>Add question {nextNumber}</DialogTitle>
          <DialogDescription>
            {exam.title} · {examLabel(exam.examId)}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          {create.isError && (
            <InlineNotice tone="danger" title="Couldn't save the question" className="mb-4">
              {(create.error as Error).message}
            </InlineNotice>
          )}
          <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,0.9fr)]">
            {/* Editor */}
            <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}>
              <Field id="q-text" label="Question" error={errors.questionText?.message}>
                <Textarea id="q-text" rows={4} placeholder="Type the question exactly as candidates should see it…" aria-invalid={!!errors.questionText} className="text-[15px]" {...register("questionText")} />
              </Field>

              <fieldset className="space-y-2.5">
                <legend className="mb-1.5 flex w-full items-center justify-between text-[13px] font-medium">
                  <span>Options</span>
                  <span className="text-xs font-normal text-muted">Select the circle to mark the correct answer</span>
                </legend>
                {OPTION_KEYS.map((key) => {
                  const field = `option${key}` as const;
                  const isCorrect = values.correctAnswer === key;
                  return (
                    <div key={key}>
                      <div className={cn("flex items-center gap-2 rounded-lg border bg-surface p-1.5 pl-2 transition-colors", isCorrect ? "border-green-300 bg-success-soft" : "border-line", errors[field] && "border-danger")}>
                        <button
                          type="button"
                          onClick={() => setValue("correctAnswer", key, { shouldValidate: true })}
                          aria-pressed={isCorrect}
                          aria-label={`Mark option ${key} as correct`}
                          className={cn("flex size-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold transition-colors", isCorrect ? "border-green-600 bg-success text-white" : "border-line-strong text-muted hover:border-success hover:text-success")}
                        >
                          {key}
                        </button>
                        <input
                          id={`q-opt-${key}`}
                          placeholder={`Option ${key}`}
                          aria-invalid={!!errors[field]}
                          aria-label={`Option ${key}`}
                          className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-subtle"
                          {...register(field)}
                        />
                        {isCorrect && <Badge tone="success" className="mr-1 hidden sm:inline-flex">Correct</Badge>}
                      </div>
                      {errors[field] && <p className="mt-1 text-xs font-medium text-danger">{errors[field]?.message}</p>}
                    </div>
                  );
                })}
                {errors.correctAnswer && <p className="text-xs font-medium text-danger" role="alert">{errors.correctAnswer.message}</p>}
              </fieldset>

              <Field id="q-marks" label="Marks" error={errors.marks?.message} className="max-w-40">
                <Input id="q-marks" type="number" min={1} step={1} inputMode="numeric" aria-invalid={!!errors.marks} {...register("marks", { valueAsNumber: true })} />
              </Field>
            </form>

            {/* Preview */}
            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <Eye className="size-4" /> Candidate preview
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wide text-muted">Question {nextNumber}</span>
                  <Badge tone="neutral">{pluralize(Number.isFinite(values.marks) ? Number(values.marks) : 0, "mark")}</Badge>
                </div>
                <p className="mb-4 whitespace-pre-wrap break-words text-[15px] font-medium leading-relaxed text-ink">
                  {values.questionText?.trim() || <span className="font-normal italic text-subtle">Your question will appear here.</span>}
                </p>
                <OptionList name="preview" options={OPTION_KEYS.map((k) => ({ key: k, text: (values[`option${k}`] as string) ?? "" }))} selected={null} disabled highlight={values.correctAnswer ?? null} />
              </div>
              <p className="mt-3 flex gap-1.5 text-xs leading-relaxed text-muted">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                The green highlight is visible to you only. Candidates see the options without the correct answer. Questions can't be edited or deleted after saving yet, so check them before you save.
              </p>
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={create.isPending}>Cancel</Button>
          <Button type="button" variant="secondary" onClick={() => save(true)} disabled={create.isPending}>Save &amp; add another</Button>
          <Button type="button" onClick={() => save(false)} loading={create.isPending}>Save question</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
