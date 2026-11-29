import { LogoMark } from "./Logo";

export function LoadingScreen({ label = "Loading EduAssess…" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas" role="status" aria-live="polite">
      <LogoMark className="size-10 animate-pulse" />
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}
