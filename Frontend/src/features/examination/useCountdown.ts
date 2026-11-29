import { useEffect, useRef, useState } from "react";

export type TimerPhase = "normal" | "warning" | "critical" | "final" | "expired";

export function phaseFor(remainingMs: number): TimerPhase {
  if (remainingMs <= 0) return "expired";
  if (remainingMs <= 60_000) return "final";
  if (remainingMs <= 5 * 60_000) return "critical";
  if (remainingMs <= 10 * 60_000) return "warning";
  return "normal";
}

/**
 * Drift-free countdown: remaining time is always recomputed from the absolute
 * deadline (Date.now()), so background-tab throttling or a sleeping laptop
 * can't make the clock run slow. Ticks are aligned to the next whole second.
 */
export function useCountdown(deadlineAt: number, { onPhaseChange, onExpire }: { onPhaseChange?: (phase: TimerPhase, prev: TimerPhase) => void; onExpire?: () => void } = {}) {
  const [remaining, setRemaining] = useState(() => deadlineAt - Date.now());
  const phaseRef = useRef<TimerPhase>(phaseFor(deadlineAt - Date.now()));
  const expiredRef = useRef(false);
  const cbs = useRef({ onPhaseChange, onExpire });
  cbs.current = { onPhaseChange, onExpire };

  useEffect(() => {
    let timeout: number;
    const tick = () => {
      const r = deadlineAt - Date.now();
      setRemaining(r);
      const phase = phaseFor(r);
      if (phase !== phaseRef.current) {
        const prev = phaseRef.current;
        phaseRef.current = phase;
        cbs.current.onPhaseChange?.(phase, prev);
      }
      if (r <= 0) {
        if (!expiredRef.current) {
          expiredRef.current = true;
          cbs.current.onExpire?.();
        }
        return;
      }
      timeout = window.setTimeout(tick, (r % 1000) + 15 || 1000);
    };
    tick();
    const onVisible = () => document.visibilityState === "visible" && (window.clearTimeout(timeout), tick());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [deadlineAt]);

  return { remainingMs: Math.max(0, remaining), phase: phaseFor(remaining) };
}
