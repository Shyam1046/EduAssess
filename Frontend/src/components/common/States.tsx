import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Lock, RefreshCw, SearchX, ServerCrash, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/services/api/errors";
import { cn } from "@/utils/cn";

export function EmptyState({ icon, title, description, action, className, compact }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-8" : "px-6 py-14", className)}>
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-line bg-canvas text-muted [&_svg]:size-5">
        {icon ?? <Inbox />}
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function NoResults({ query, onClear }: { query?: string; onClear?: () => void }) {
  return (
    <EmptyState
      compact
      icon={<SearchX />}
      title="No matching records"
      description={query ? `Nothing matches “${query}”. Try a different search or clear the filters.` : "Try adjusting the filters."}
      action={onClear && <Button variant="secondary" size="sm" onClick={onClear}>Clear filters</Button>}
    />
  );
}

function iconFor(error: unknown) {
  if (error instanceof ApiError) {
    if (error.kind === "network" || error.kind === "timeout") return <WifiOff />;
    if (error.kind === "forbidden" || error.kind === "unauthorized") return <Lock />;
    if (error.kind === "server") return <ServerCrash />;
  }
  return <AlertTriangle />;
}

function titleFor(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case "network":
      case "timeout":
        return "Can't reach EduAssess";
      case "forbidden":
        return "Access denied";
      case "unauthorized":
        return "Session expired";
      case "not_found":
        return "Not found";
      case "server":
        return "Service error";
    }
  }
  return "Something went wrong";
}

export function ErrorState({ error, onRetry, title, className, compact }: { error: unknown; onRetry?: () => void; title?: string; className?: string; compact?: boolean }) {
  const message = error instanceof Error ? error.message : "An unexpected error occurred.";
  const status = error instanceof ApiError && error.status ? `HTTP ${error.status}` : null;
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-8" : "px-6 py-14", className)}>
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-red-100 bg-danger-soft text-danger [&_svg]:size-5">{iconFor(error)}</div>
      <h3 className="text-sm font-semibold text-ink">{title ?? titleFor(error)}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
      {status && <p className="mt-1 font-mono text-2xs text-subtle">{status}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw /> Try again
        </Button>
      )}
    </div>
  );
}

export function InlineNotice({ tone = "info", icon, title, children, className, action }: { tone?: "info" | "warning" | "danger" | "success"; icon?: ReactNode; title?: ReactNode; children?: ReactNode; className?: string; action?: ReactNode }) {
  const tones = {
    info: "border-blue-200 bg-brand-soft text-navy-900 [&_.ico]:text-brand",
    warning: "border-amber-200 bg-warning-soft text-amber-950 [&_.ico]:text-warning-ink",
    danger: "border-red-200 bg-danger-soft text-red-950 [&_.ico]:text-danger",
    success: "border-green-200 bg-success-soft text-green-950 [&_.ico]:text-success",
  } as const;
  return (
    <div className={cn("flex gap-3 rounded-lg border px-4 py-3 text-sm", tones[tone], className)} role={tone === "danger" ? "alert" : "status"}>
      {icon && <div className="ico mt-0.5 shrink-0 [&_svg]:size-4">{icon}</div>}
      <div className="min-w-0 flex-1">
        {title && <div className="font-medium">{title}</div>}
        {children && <div className={cn("leading-relaxed", title && "mt-0.5 opacity-85")}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
