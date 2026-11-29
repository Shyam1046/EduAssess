import type { ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ChartCard({ title, description, children, loading, empty, emptyText = "Not enough data to chart yet.", height = 240, action }: { title: string; description?: string; children: ReactNode; loading?: boolean; empty?: boolean; emptyText?: string; height?: number; action?: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>
        <div style={{ height }}>
          {loading ? (
            <Skeleton className="h-full w-full" />
          ) : empty ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-center">
              <BarChart3 className="size-5 text-subtle" />
              <p className="max-w-[240px] text-[13px] text-muted">{emptyText}</p>
            </div>
          ) : (
            children
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export const CHART = {
  navy: "#14213D",
  blue: "#2563EB",
  cyan: "#38BDF8",
  success: "#16A34A",
  danger: "#DC2626",
  grid: "#E2E8F0",
  axis: "#64748B",
};

export const axisProps = {
  tick: { fill: CHART.axis, fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

export function ChartTooltip({ active, payload, label, valueSuffix = "" }: { active?: boolean; payload?: { name?: string; value?: number | string; color?: string; payload?: Record<string, unknown> }[]; label?: string | number; valueSuffix?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      {label != null && <div className="mb-1 font-medium text-ink">{String(label)}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-muted">
          <span className="size-2 rounded-full" style={{ background: p.color ?? (p.payload?.fill as string) }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-3 font-semibold text-ink tabular">{p.value}{valueSuffix}</span>
        </div>
      ))}
    </div>
  );
}
