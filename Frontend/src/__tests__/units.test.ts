import { describe, expect, it } from "vitest";
import { decodeJwt, isExpired } from "@/services/auth/jwt";
import { deriveStudentId, resolveStudentId } from "@/services/auth/identity";
import { userFromToken } from "@/services/auth/authService";
import { parseAnswers, serializeAnswers } from "@/utils/answers";
import { attemptReducer, attemptSummary, paletteStatus } from "@/features/examination/attemptReducer";
import { createAttempt, reconcileQuestions } from "@/features/examination/attemptStorage";
import { phaseFor } from "@/features/examination/useCountdown";
import { formatClock, parseServerDate } from "@/utils/format";
import { toCandidateQuestion } from "@/services/questions/questionService";
import { toApiError } from "@/services/api/errors";
import { makeToken } from "@/test/server";
import { AxiosError, AxiosHeaders } from "axios";

describe("JWT handling", () => {
  it("decodes role and subject and detects expiry", () => {
    const p = decodeJwt(makeToken("admin", "ADMIN"))!;
    expect(p.sub).toBe("admin");
    expect(p.role).toBe("ADMIN");
    expect(isExpired(p)).toBe(false);
    expect(isExpired(decodeJwt(makeToken("admin", "ADMIN", -5))!)).toBe(true);
  });
  it("rejects malformed tokens and unknown roles", () => {
    expect(decodeJwt("not-a-jwt")).toBeNull();
    expect(userFromToken(makeToken("x", "SUPERUSER"))).toBeNull();
    expect(userFromToken(makeToken("x", "STUDENT", -1))).toBeNull();
  });
  it("gives students a stable numeric candidate ID and admins none", () => {
    expect(deriveStudentId("student")).toBe(deriveStudentId("Student "));
    expect(deriveStudentId("student")).toBeGreaterThanOrEqual(100000);
    expect(deriveStudentId("student")).toBeLessThan(1000000);
    expect(userFromToken(makeToken("student", "STUDENT"))!.studentId).toBe(deriveStudentId("student"));
    expect(userFromToken(makeToken("admin", "ADMIN"))!.studentId).toBeNull();
    expect(resolveStudentId({ sub: "x", studentId: 4242 })).toBe(4242);
  });
});

describe("answers serialisation", () => {
  it("round-trips the v1 envelope and drops invalid keys", () => {
    const raw = serializeAnswers({ 11: "B", 12: "C", 13: "Z" as never });
    expect(JSON.parse(raw)).toEqual({ v: 1, answers: { "11": "B", "12": "C" } });
    expect(parseAnswers(raw)).toEqual({ ok: true, answers: { 11: "B", 12: "C" }, version: 1 });
  });
  it("accepts a bare map and reports unknown formats", () => {
    expect(parseAnswers('{"5":"a"}')).toMatchObject({ ok: true, answers: { 5: "A" } });
    expect(parseAnswers("A,B,C")).toEqual({ ok: false, raw: "A,B,C" });
    expect(parseAnswers(null)).toMatchObject({ ok: true, answers: {} });
  });
});

describe("candidate question sanitisation", () => {
  it("never carries correctAnswer", () => {
    const q = toCandidateQuestion({ questionId: 1, examId: 2, questionText: "Q", optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: "B", marks: 3 });
    expect(JSON.stringify(q)).not.toContain("correctAnswer");
    expect(q.options.map((o) => o.key)).toEqual(["A", "B", "C", "D"]);
  });
});

describe("attempt state machine", () => {
  const base = createAttempt({ examId: 1, studentId: 9, examTitle: "T", questionIds: [11, 12, 13], durationMinutes: 10, knownSubmissionIds: [], now: 0 });
  it("computes deadline from duration", () => expect(base.deadlineAt).toBe(600_000));
  it("tracks answers, visits, review marks and palette status", () => {
    let s = attemptReducer(base, { type: "select", questionId: 11, key: "A" });
    s = attemptReducer(s, { type: "goto", index: 1 });
    s = attemptReducer(s, { type: "toggleMark", questionId: 12 });
    s = attemptReducer(s, { type: "goto", index: 2 });
    expect(paletteStatus(s, 0)).toBe("answered");
    expect(paletteStatus(s, 1)).toBe("marked");
    expect(paletteStatus(s, 2)).toBe("current");
    s = attemptReducer(s, { type: "goto", index: 0 });
    expect(paletteStatus(s, 2)).toBe("unanswered");
    expect(attemptSummary(s)).toMatchObject({ total: 3, answered: 1, unanswered: 2, marked: 1 });
    s = attemptReducer(s, { type: "clear", questionId: 11 });
    expect(s.answers).toEqual({});
  });
  it("clamps navigation to the question range", () => {
    expect(attemptReducer(base, { type: "goto", index: 99 }).currentIndex).toBe(2);
    expect(attemptReducer(base, { type: "goto", index: -4 }).currentIndex).toBe(0);
  });
  it("keeps answers for surviving questions when the set changes", () => {
    const s = { ...base, answers: { 11: "A" as const, 13: "D" as const } };
    const r = reconcileQuestions(s, [11, 14]);
    expect(r.changed).toBe(true);
    expect(r.state.answers).toEqual({ 11: "A" });
  });
});

describe("timer", () => {
  it("formats HH:MM:SS and maps warning phases", () => {
    expect(formatClock(3_725_000)).toBe("01:02:05");
    expect(formatClock(-10)).toBe("00:00:00");
    expect(phaseFor(11 * 60_000)).toBe("normal");
    expect(phaseFor(10 * 60_000)).toBe("warning");
    expect(phaseFor(5 * 60_000)).toBe("critical");
    expect(phaseFor(60_000)).toBe("final");
    expect(phaseFor(0)).toBe("expired");
  });
});

describe("misc", () => {
  it("parses Spring LocalDateTime with microseconds", () => {
    expect(parseServerDate("2026-11-28T18:22:05.123456")?.getMinutes()).toBe(22);
    expect(parseServerDate("garbage")).toBeNull();
  });
  it("classifies HTTP errors", () => {
    const mk = (status: number) => new AxiosError("x", "ERR", undefined, undefined, { status, data: {}, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } });
    expect(toApiError(mk(401)).kind).toBe("unauthorized");
    expect(toApiError(mk(403)).kind).toBe("forbidden");
    expect(toApiError(mk(404)).kind).toBe("not_found");
    expect(toApiError(mk(500)).kind).toBe("server");
    expect(toApiError(new AxiosError("net", "ERR_NETWORK")).kind).toBe("network");
  });
});
