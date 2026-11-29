import { OPTION_KEYS, type OptionKey } from "@/types/api";

/**
 * Submission.answers serialisation contract.
 *
 * The backend stores `answers` as an opaque TEXT column and never parses it
 * (SubmissionService only saves it). The frontend therefore defines the format:
 *
 *   {"v":1,"answers":{"<questionId>":"A"|"B"|"C"|"D", ...}}
 *
 * - Keys are question IDs as strings (JSON object keys).
 * - Unanswered questions are omitted.
 * - `v` lets a future server-side grader detect the format.
 */
export const ANSWERS_FORMAT_VERSION = 1;

export type AnswerMap = Record<number, OptionKey>;

export function serializeAnswers(answers: AnswerMap): string {
  const out: Record<string, OptionKey> = {};
  for (const [id, key] of Object.entries(answers)) {
    if (OPTION_KEYS.includes(key as OptionKey)) out[String(id)] = key as OptionKey;
  }
  return JSON.stringify({ v: ANSWERS_FORMAT_VERSION, answers: out });
}

export type ParsedAnswers =
  | { ok: true; answers: AnswerMap; version: number | null }
  | { ok: false; raw: string };

/** Tolerant parser: accepts the v1 envelope or a bare {id: key} map; anything else is returned raw. */
export function parseAnswers(raw: string | null | undefined): ParsedAnswers {
  if (!raw) return { ok: true, answers: {}, version: null };
  try {
    const data = JSON.parse(raw);
    const map = data && typeof data === "object" && data.answers && typeof data.answers === "object" ? data.answers : data;
    if (!map || typeof map !== "object" || Array.isArray(map)) return { ok: false, raw };
    const answers: AnswerMap = {};
    for (const [id, key] of Object.entries(map)) {
      const k = String(key).toUpperCase();
      if (/^\d+$/.test(id) && OPTION_KEYS.includes(k as OptionKey)) answers[Number(id)] = k as OptionKey;
    }
    return { ok: true, answers, version: typeof data?.v === "number" ? data.v : null };
  } catch {
    return { ok: false, raw };
  }
}
