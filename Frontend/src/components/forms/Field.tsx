import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/utils/cn";

export function Field({ id, label, error, hint, children, className, optional, trailing }: { id: string; label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string; optional?: boolean; trailing?: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {optional && <span className="ml-1 font-normal text-subtle">(optional)</span>}
        </Label>
        {trailing}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
