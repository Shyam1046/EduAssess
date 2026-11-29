import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TH, TR, TD } from "@/components/ui/table";
import type { SortDir } from "@/hooks/useTableState";
import { cn } from "@/utils/cn";

export function SortableTH<K extends string>({ label, sortKey, sort, onSort, className, align = "left" }: { label: string; sortKey: K; sort: { key: K; dir: SortDir }; onSort: (k: K) => void; className?: string; align?: "left" | "right" }) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TH className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(sortKey)} className={cn("inline-flex items-center gap-1 uppercase tracking-wide hover:text-ink", align === "right" && "ml-auto flex-row-reverse", active && "text-ink")}>
        {label}
        <Icon className={cn("size-3", !active && "opacity-40")} aria-hidden />
      </button>
    </TH>
  );
}

export function TableSkeletonRows({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TR key={i} className="hover:bg-transparent">
          {Array.from({ length: columns }).map((__, j) => (
            <TD key={j}>
              <Skeleton className={cn("h-4", j === 0 ? "w-14" : j === 1 ? "w-40" : "w-20")} />
            </TD>
          ))}
        </TR>
      ))}
    </>
  );
}

export function Pagination({ page, pageCount, total, pageSize, onPage, noun = "records" }: { page: number; pageCount: number; total: number; pageSize: number; onPage: (p: number) => void; noun?: string }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-muted sm:flex-row">
      <span className="tabular">
        Showing <span className="font-medium text-ink">{from}–{to}</span> of <span className="font-medium text-ink">{total}</span> {noun}
      </span>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon-sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <span className="tabular px-2">
            Page {page} of {pageCount}
          </span>
          <Button variant="secondary" size="icon-sm" onClick={() => onPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}

export function TableToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between", className)}>{children}</div>;
}
