import { cn } from "@/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-md bg-[linear-gradient(90deg,#f1f5f9_0px,#e2e8f0_80px,#f1f5f9_160px)] bg-[length:800px_100%] animate-shimmer",
        className,
      )}
    />
  );
}
