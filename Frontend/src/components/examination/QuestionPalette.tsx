import { memo } from "react";
import { Bookmark } from "lucide-react";
import { paletteStatus, type PaletteStatus } from "@/features/examination/attemptReducer";
import type { AttemptState } from "@/features/examination/attemptStorage";
import { cn } from "@/utils/cn";

export const PALETTE_STYLES: Record<PaletteStatus, string> = {
  current: "border-brand bg-brand text-white ring-2 ring-brand/25 ring-offset-1",
  answered: "border-success bg-success text-white",
  marked: "border-warning bg-warning text-white",
  "marked-answered": "border-warning bg-warning text-white",
  unanswered: "border-red-300 bg-danger-soft text-danger",
  "not-visited": "border-line bg-hover text-muted",
};

export const PALETTE_LABELS: Record<PaletteStatus, string> = {
  current: "Current",
  answered: "Answered",
  marked: "Marked for review",
  "marked-answered": "Answered & marked",
  unanswered: "Not answered",
  "not-visited": "Not visited",
};

export const QuestionPalette = memo(function QuestionPalette({ state, onJump, disabled }: { state: AttemptState; onJump: (index: number) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5" role="list" aria-label="Question navigation">
      {state.questionIds.map((id, i) => {
        const status = paletteStatus(state, i);
        const answeredUnderlying = id in state.answers;
        return (
          <button
            key={id}
            role="listitem"
            type="button"
            disabled={disabled}
            onClick={() => onJump(i)}
            aria-current={status === "current" ? "step" : undefined}
            aria-label={`Question ${i + 1}: ${PALETTE_LABELS[status]}${status === "current" && answeredUnderlying ? ", answered" : ""}${state.marked.includes(id) && status === "current" ? ", marked for review" : ""}`}
            className={cn("relative flex h-10 items-center justify-center rounded-md border text-[13px] font-semibold tabular transition-[transform,background-color] duration-100 hover:scale-[1.04] active:scale-95 disabled:hover:scale-100", PALETTE_STYLES[status])}
          >
            {i + 1}
            {status === "marked-answered" && <span className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-surface bg-success" aria-hidden />}
            {status === "current" && state.marked.includes(id) && <Bookmark className="absolute -right-1 -top-1 size-3 fill-warning text-warning" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
});

export function PaletteLegend() {
  const items: PaletteStatus[] = ["answered", "unanswered", "marked", "marked-answered", "not-visited", "current"];
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-muted">
      {items.map((s) => (
        <li key={s} className="flex items-center gap-2">
          <span className={cn("relative size-4 shrink-0 rounded border", PALETTE_STYLES[s], s === "current" && "ring-1 ring-offset-0")}>
            {s === "marked-answered" && <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-success ring-1 ring-surface" />}
          </span>
          {PALETTE_LABELS[s]}
        </li>
      ))}
    </ul>
  );
}
