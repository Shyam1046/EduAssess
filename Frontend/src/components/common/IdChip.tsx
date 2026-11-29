import { cn } from "@/utils/cn";

export function IdChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-xs text-muted tabular", className)}>{children}</span>;
}
