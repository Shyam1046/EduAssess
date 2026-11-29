import type { ReactNode } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Button } from "@/components/ui/button";

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirm", tone = "danger", loading, onConfirm, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; confirmLabel?: string; tone?: "danger" | "primary"; loading?: boolean; onConfirm: () => void; children?: ReactNode }) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !loading && onOpenChange(o)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-navy-950/40 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-surface shadow-pop data-[state=open]:animate-[dialog-in_180ms_cubic-bezier(0.16,1,0.3,1)]">
          <div className="px-6 pt-6 pb-4">
            <AlertDialog.Title className="text-base font-semibold text-ink">{title}</AlertDialog.Title>
            {description && <AlertDialog.Description className="mt-1.5 text-sm leading-relaxed text-muted">{description}</AlertDialog.Description>}
            {children}
          </div>
          <div className="flex flex-col-reverse gap-2 rounded-b-xl border-t border-line bg-canvas/60 px-6 py-4 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={loading}>Cancel</Button>
            </AlertDialog.Cancel>
            <Button variant={tone === "danger" ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
