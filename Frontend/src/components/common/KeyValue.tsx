import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function KeyValueGrid({ items, className, columns = 4 }: { items: { label: string; value: ReactNode; hint?: ReactNode }[]; className?: string; columns?: 2 | 3 | 4 }) {
  return (
    <dl className={cn("grid gap-px overflow-hidden rounded-xl border border-line bg-line", { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns], className)}>
      {items.map((it) => (
        <div key={it.label} className="bg-surface px-5 py-4">
          <dt className="text-xs font-medium text-muted">{it.label}</dt>
          <dd className="mt-1 text-lg font-semibold tracking-tight text-ink tabular">{it.value}</dd>
          {it.hint && <dd className="mt-0.5 text-xs text-muted">{it.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
