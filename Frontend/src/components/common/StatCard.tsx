import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/utils/cn";

/**
 * value === null means "unavailable" (request failed / not derivable),
 * which is rendered distinctly from a real 0.
 */
export function StatCard({ label, value, icon, hint, loading, unavailableReason, footer, className }: { label: string; value: ReactNode | null; icon: ReactNode; hint?: ReactNode; loading?: boolean; unavailableReason?: string; footer?: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand [&_svg]:size-4">{icon}</span>
      </div>
      <div className="mt-3 min-h-9">
        {loading ? (
          <Skeleton className="h-8 w-20" />
        ) : value === null ? (
          <Tooltip content={unavailableReason ?? "This metric couldn't be loaded."}>
            <span className="inline-flex cursor-help items-baseline gap-2">
              <span className="text-[28px] font-semibold leading-none tracking-tight text-subtle">—</span>
              <span className="text-xs font-medium text-muted underline decoration-dotted underline-offset-2">Unavailable</span>
            </span>
          </Tooltip>
        ) : (
          <span className="tabular text-[28px] font-semibold leading-none tracking-tight text-ink">{value}</span>
        )}
      </div>
      {hint && !loading && <div className="mt-2 text-xs text-muted">{hint}</div>}
      {footer}
    </Card>
  );
}
