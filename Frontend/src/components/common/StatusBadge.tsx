import { CheckCircle2, CircleDashed, Clock, Loader2, XCircle, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import type { EvaluationState } from "@/types/domain";

export function EvaluationBadge({ state }: { state: EvaluationState }) {
  switch (state.kind) {
    case "loading":
      return (
        <Badge tone="neutral">
          <Loader2 className="size-3 animate-spin" /> Checking
        </Badge>
      );
    case "pending":
      return (
        <Tooltip content="No evaluation record exists for this submission yet.">
          <Badge tone="warning">
            <Clock className="size-3" /> Pending
          </Badge>
        </Tooltip>
      );
    case "error":
      return (
        <Tooltip content={state.message}>
          <Badge tone="neutral">
            <CircleDashed className="size-3" /> Unavailable
          </Badge>
        </Tooltip>
      );
    case "evaluated":
      if (state.result === "PASS")
        return (
          <Badge tone="success">
            <CheckCircle2 className="size-3" /> Pass
          </Badge>
        );
      if (state.result === "FAIL")
        return (
          <Badge tone="danger">
            <XCircle className="size-3" /> Fail
          </Badge>
        );
      return (
        <Badge tone="neutral">
          <AlertCircle className="size-3" /> {state.raw ?? "Unknown"}
        </Badge>
      );
  }
}

export function ResultBadge({ status }: { status: string | null | undefined }) {
  const s = status?.toUpperCase();
  if (s === "PASS") return <EvaluationBadge state={{ kind: "evaluated", evaluationId: 0, score: null, result: "PASS", raw: status ?? null }} />;
  if (s === "FAIL") return <EvaluationBadge state={{ kind: "evaluated", evaluationId: 0, score: null, result: "FAIL", raw: status ?? null }} />;
  return <EvaluationBadge state={{ kind: "evaluated", evaluationId: 0, score: null, result: "OTHER", raw: status ?? null }} />;
}
