import { memo } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { OPTION_KEYS, type OptionKey, type QuestionDto } from "@/types/api";
import { cn } from "@/utils/cn";
import { pluralize } from "@/utils/format";

/** Admin-only rendering (shows correct answer). */
export const QuestionCard = memo(function QuestionCard({ question, index, onOpen, compact }: { question: QuestionDto; index: number; onOpen?: () => void; compact?: boolean }) {
  const correct = question.correctAnswer?.trim().toUpperCase() as OptionKey | undefined;
  const opts: Record<OptionKey, string | null> = { A: question.optionA, B: question.optionB, C: question.optionC, D: question.optionD };
  return (
    <article className={cn("rounded-xl border border-line bg-surface p-4 transition-colors sm:p-5", onOpen && "cursor-pointer hover:border-line-strong")} onClick={onOpen} onKeyDown={(e) => onOpen && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())} tabIndex={onOpen ? 0 : undefined} role={onOpen ? "button" : undefined} aria-label={onOpen ? `Open question ${index}` : undefined}>
      <header className="mb-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-navy-900 text-xs font-semibold text-white tabular">{index}</span>
          <span className="font-mono text-2xs text-subtle">Q-{question.questionId}</span>
        </div>
        <Badge tone="neutral">{pluralize(question.marks ?? 0, "mark")}</Badge>
      </header>
      <p className={cn("whitespace-pre-wrap break-words text-[14.5px] font-medium leading-relaxed text-ink", compact && "line-clamp-2")}>{question.questionText || <span className="italic text-subtle">No question text</span>}</p>
      <ul className={cn("mt-3 grid gap-1.5", !compact && "sm:grid-cols-2")}>
        {OPTION_KEYS.map((k) => (
          <li key={k} className={cn("flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-[13px]", correct === k ? "border-green-200 bg-success-soft text-green-900" : "border-transparent bg-canvas text-ink")}>
            <span className={cn("font-semibold", correct === k ? "text-success" : "text-muted")}>{k}</span>
            <span className={cn("min-w-0 flex-1 break-words", compact && "truncate")}>{opts[k] || "—"}</span>
            {correct === k && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-label="Correct answer" />}
          </li>
        ))}
      </ul>
      {correct && !OPTION_KEYS.includes(correct) && <p className="mt-2 text-xs text-warning-ink">Stored correct answer “{question.correctAnswer}” doesn't match an option key.</p>}
    </article>
  );
});
