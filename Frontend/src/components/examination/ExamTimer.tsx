import { memo } from "react";
import { Clock } from "lucide-react";
import { useCountdown, type TimerPhase } from "@/features/examination/useCountdown";
import { formatClock } from "@/utils/format";
import { cn } from "@/utils/cn";

const STYLES: Record<TimerPhase, string> = {
  normal: "border-line bg-surface text-ink",
  warning: "border-amber-200 bg-warning-soft text-warning-ink",
  critical: "border-red-200 bg-danger-soft text-danger",
  final: "border-danger bg-danger text-white animate-pulse",
  expired: "border-danger bg-danger text-white",
};

const LABEL: Record<TimerPhase, string> = {
  normal: "Time remaining",
  warning: "Under 10 minutes left",
  critical: "Under 5 minutes left",
  final: "Final minute",
  expired: "Time is up",
};

/**
 * Owns the 1 Hz re-render so the rest of the exam screen doesn't re-render
 * every second.
 */
export const ExamTimer = memo(function ExamTimer({ deadlineAt, onPhaseChange, onExpire, compact }: { deadlineAt: number; onPhaseChange?: (p: TimerPhase, prev: TimerPhase) => void; onExpire?: () => void; compact?: boolean }) {
  const { remainingMs, phase } = useCountdown(deadlineAt, { onPhaseChange, onExpire });
  return (
    <div className={cn("flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition-colors", STYLES[phase])} role="timer" aria-label={`${LABEL[phase]}: ${formatClock(remainingMs)}`}>
      <Clock className="size-4 shrink-0" aria-hidden />
      <div className="leading-none">
        {!compact && <div className="mb-1 text-2xs font-medium uppercase tracking-wide opacity-80">{LABEL[phase]}</div>}
        <div className="font-mono text-[17px] font-semibold tabular" aria-hidden>{formatClock(remainingMs)}</div>
      </div>
    </div>
  );
});
