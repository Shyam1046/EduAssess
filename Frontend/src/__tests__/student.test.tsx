import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { renderApp } from "@/test/renderApp";
import { API, db, server } from "@/test/server";
import { deriveStudentId } from "@/services/auth/identity";
import { attemptKey } from "@/features/examination/attemptStorage";
import { useCountdown } from "@/features/examination/useCountdown";

const SID = deriveStudentId("student");

async function startExam(examId = 1) {
  const user = userEvent.setup();
  const utils = renderApp(`/student/exams/${examId}/instructions`, { as: "STUDENT" });
  await screen.findByRole("heading", { name: "Instructions" });
  await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeDisabled());
  await user.click(screen.getByRole("checkbox"));
  await waitFor(() => expect(screen.getByRole("button", { name: /start examination/i })).not.toBeDisabled());
  await user.click(screen.getByRole("button", { name: /start examination/i }));
  await screen.findByText("Which structure is LIFO?");
  return { user, ...utils };
}
const stored = (examId = 1) => JSON.parse(localStorage.getItem(attemptKey(SID, examId)) ?? "null");

describe("student: examinations", () => {
  it("lists available examinations with question counts", async () => {
    renderApp("/student/exams", { as: "STUDENT" });
    const card = (await screen.findByText("Data Structures Mid-Term")).closest("article")!;
    await waitFor(() => expect(within(card).getByText("2")).toBeInTheDocument());
    expect(screen.getByText("Operating Systems Quiz")).toBeInTheDocument();
  });

  it("shows the empty state when there are no examinations", async () => {
    db.exams = [];
    renderApp("/student/exams", { as: "STUDENT" });
    expect(await screen.findByText("No examinations are available at the moment.")).toBeInTheDocument();
  });
});

describe("student: live examination", () => {
  it("navigates, answers, marks for review and persists locally without correct answers", async () => {
    const { user } = await startExam();
    await user.click(screen.getByRole("radio", { name: /Option B: Stack/ }));
    expect(stored().answers).toEqual({ 11: "B" });
    await user.click(screen.getByRole("button", { name: /save & next/i }));
    expect(await screen.findByText("Worst-case quicksort complexity?")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /mark for review/i })[0]);
    await user.click(screen.getByRole("button", { name: /^previous$/i }));
    expect(await screen.findByRole("radio", { name: /Option B: Stack/ })).toBeChecked();
    const s = stored();
    expect(s.marked).toEqual([12]);
    expect(s.visited).toEqual([11, 12]);
    expect(JSON.stringify(localStorage)).not.toContain("correctAnswer");
    // palette reflects state
    expect(screen.getAllByRole("listitem", { name: /Question 2: Marked for review/ }).length).toBeGreaterThan(0);
  });

  it("restores progress after a reload", async () => {
    const { user, unmount } = await startExam();
    await user.click(screen.getByRole("radio", { name: /Option B: Stack/ }));
    await user.click(screen.getByRole("button", { name: /save & next/i }));
    unmount();
    renderApp("/student/exams/1/attempt", { as: "STUDENT" });
    expect(await screen.findByText("Worst-case quicksort complexity?")).toBeInTheDocument();
    await user.click(screen.getAllByRole("listitem", { name: /Question 1/ })[0]);
    expect(await screen.findByRole("radio", { name: /Option B: Stack/ })).toBeChecked();
  });

  it("confirms with a summary, submits the serialised answers and prevents duplicates", async () => {
    server.use(
      http.post(`${API}/submissions`, async ({ request }) => {
        const body = (await request.json()) as { examId: number; studentId: number; answers: string };
        db.requests.push({ method: "POST", path: "/api/submissions", auth: request.headers.get("authorization"), body });
        await delay(150);
        const s = { submissionId: 700, ...body, submittedAt: "2026-11-28T12:00:00" };
        db.submissions.push(s);
        db.evaluations.push({ evaluationId: 800, submissionId: 700, score: 85, resultStatus: "PASS" });
        return HttpResponse.json(s);
      }),
    );
    const { user } = await startExam();
    await user.click(screen.getByRole("radio", { name: /Option B: Stack/ }));
    await user.click(screen.getAllByRole("button", { name: /submit examination/i })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Answered").previousSibling).toHaveTextContent("1");
    expect(within(dialog).getByText("Unanswered").previousSibling).toHaveTextContent("1");
    const confirm = within(dialog).getByRole("button", { name: /submit examination/i });
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(confirm);
    await user.click(confirm).catch(() => {}); // second click while in flight
    expect(await screen.findByText("Examination submitted")).toBeInTheDocument();
    const posts = db.requests.filter((r) => r.method === "POST" && r.path === "/api/submissions");
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toEqual({ examId: 1, studentId: SID, answers: '{"v":1,"answers":{"11":"B"}}' });
    expect(screen.getByText("SUB-0700")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Pass")).toBeInTheDocument());
    expect(stored()).toBeNull();
  });

  it("recovers when the server errors after saving the submission", async () => {
    db.failNextSubmissionAfterSave = true;
    const { user } = await startExam();
    await user.click(screen.getByRole("radio", { name: /Option B: Stack/ }));
    await user.click(screen.getAllByRole("button", { name: /submit examination/i })[0]);
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: /submit examination/i }));
    expect(await screen.findByText("We couldn't confirm your submission")).toBeInTheDocument();
    expect(stored()).not.toBeNull();
    await user.click(screen.getByRole("button", { name: /check status/i }));
    expect(await screen.findByText("Examination submitted")).toBeInTheDocument();
    expect(screen.getByText(/confirmed this submission with the server/)).toBeInTheDocument();
    expect(db.submissions).toHaveLength(1);
    await waitFor(() => expect(screen.getByText("Pending")).toBeInTheDocument());
  });

  it("does not offer a resubmit path that hides a 403", async () => {
    server.use(http.post(`${API}/submissions`, () => new HttpResponse(null, { status: 403 })));
    const { user } = await startExam();
    await user.click(screen.getAllByRole("button", { name: /submit examination/i })[0]);
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: /submit examination/i }));
    expect(await screen.findByText("Submission not recorded")).toBeInTheDocument();
    expect(screen.getByText(/don't have permission/)).toBeInTheDocument();
  });
});

describe("countdown", () => {
  afterEach(() => vi.useRealTimers());
  it("derives remaining time from the deadline and fires phase and expiry callbacks", () => {
    vi.useFakeTimers();
    const start = new Date("2026-11-28T10:00:00Z").getTime();
    vi.setSystemTime(start);
    const onExpire = vi.fn();
    const phases: string[] = [];
    const { result } = renderHook(() => useCountdown(start + 11 * 60_000, { onExpire, onPhaseChange: (p) => phases.push(p) }));
    expect(result.current.phase).toBe("normal");
    act(() => vi.advanceTimersByTime(60_100));
    expect(result.current.phase).toBe("warning");
    // simulate a throttled tab: clock jumps without timers firing
    act(() => {
      vi.setSystemTime(start + 10 * 60_000 + 30_000);
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.phase).toBe("final");
    act(() => vi.advanceTimersByTime(40_000));
    expect(result.current.remainingMs).toBe(0);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(phases).toEqual(["warning", "final", "expired"]);
    vi.useRealTimers();
  });
});

describe("student: results", () => {
  it("retrieves submissions by student ID and evaluations per submission", async () => {
    db.submissions.push({ submissionId: 610, examId: 1, studentId: SID, answers: "{}", submittedAt: "2026-11-27T09:00:00" }, { submissionId: 611, examId: 2, studentId: SID, answers: "{}", submittedAt: "2026-11-28T09:00:00" }, { submissionId: 612, examId: 2, studentId: 999999, answers: "{}", submittedAt: "2026-11-28T09:00:00" });
    db.evaluations.push({ evaluationId: 710, submissionId: 610, score: 32, resultStatus: "FAIL" });
    renderApp("/student/results", { as: "STUDENT" });
    expect(await screen.findByText("Examination history")).toBeInTheDocument();
    const r610 = screen.getByText("SUB-0610").closest("tr")!;
    await waitFor(() => expect(within(r610).getByText("Fail")).toBeInTheDocument());
    expect(within(r610).getByText("32")).toBeInTheDocument();
    expect(within(screen.getByText("SUB-0611").closest("tr")!).getByText("Pending")).toBeInTheDocument();
    expect(screen.queryByText("SUB-0612")).not.toBeInTheDocument();
    expect(db.requests.some((r) => r.path === `/api/submissions/student/${SID}`)).toBe(true);
  });

  it("shows the empty state with no submissions", async () => {
    renderApp("/student/results", { as: "STUDENT" });
    expect(await screen.findByText("You haven't submitted any examinations yet.")).toBeInTheDocument();
  });
});
