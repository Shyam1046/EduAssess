import { cn } from "@/utils/cn";

export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill={inverted ? "#ffffff" : "#14213D"} />
      <path d="M9 10.5h11M9 16h8M9 21.5h11" stroke={inverted ? "#14213D" : "#ffffff"} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="23.5" cy="16" r="2.4" fill="#38BDF8" />
    </svg>
  );
}

export function Logo({ className, inverted = false, collapsed = false }: { className?: string; inverted?: boolean; collapsed?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark inverted={inverted} />
      {!collapsed && (
        <div className="leading-none">
          <div className={cn("text-[15px] font-bold tracking-[0.08em]", inverted ? "text-white" : "text-navy-900")}>EDUASSESS</div>
          <div className={cn("mt-1 text-2xs font-medium tracking-wide", inverted ? "text-blue-200/80" : "text-muted")}>Global</div>
        </div>
      )}
    </div>
  );
}
