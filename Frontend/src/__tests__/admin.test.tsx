import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderApp } from "@/test/renderApp";
import { API, db, server } from "@/test/server";

describe("administrator: examinations", () => {
  it("lists examinations with question counts", async () => {
    renderApp("/admin/exams", { as: "ADMIN" });
    const row = (await screen.findByText("Data Structures Mid-Term")).closest("tr")!;
    await waitFor(() => expect(within(row).getByText("2")).toBeInTheDocument());
    expect(screen.getByText("Operating Systems Quiz")).toBeInTheDocument();
  });

  it("validates and creates an examination", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/admin/exams", { as: "ADMIN" });
    await user.click(await screen.findByRole("button", { name: /new examination/i }));
    const dialog = await screen.findByRole("dialog");
    await user.clear(within(dialog).getByLabelText(/duration/i));
    await user.type(within(dialog).getByLabelText(/duration/i), "0");
    await user.click(within(dialog).getByRole("button", { name: "Create examination" }));
    expect(await within(dialog).findByText("Examination title is required")).toBeInTheDocument();
    expect(within(dialog).getByText("Duration must be greater than zero")).toBeInTheDocument();
    expect(db.requests.some((r) => r.method === "POST" && r.path === "/api/exams")).toBe(false);

    await user.type(within(dialog).getByLabelText(/examination title/i), "Networks Final");
    await user.clear(within(dialog).getByLabelText(/duration/i));
    await user.type(within(dialog).getByLabelText(/duration/i), "45");
    await user.click(within(dialog).getByRole("button", { name: "Create examination" }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/admin\/exams\/\d+$/));
    const post = db.requests.find((r) => r.method === "POST" && r.path === "/api/exams")!;
    expect(post.body).toEqual({ title: "Networks Final", duration: 45, totalMarks: 100 });
  });

  it("preserves input and shows the error when creation fails", async () => {
    server.use(http.post(`${API}/exams`, () => new HttpResponse(null, { status: 403 })));
    const user = userEvent.setup();
    renderApp("/admin/exams", { as: "ADMIN" });
    await user.click(await screen.findByRole("button", { name: /new examination/i }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/examination title/i), "Will fail");
    await user.click(within(dialog).getByRole("button", { name: "Create examination" }));
    expect(await within(dialog).findByText(/don't have permission/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/examination title/i)).toHaveValue("Will fail");
  });

  it("edits an examination with PUT", async () => {
    const user = userEvent.setup();
    renderApp("/admin/exams/2", { as: "ADMIN" });
    await user.click(await screen.findByRole("button", { name: /^edit$/i }));
    const dialog = await screen.findByRole("dialog");
    const title = within(dialog).getByLabelText(/examination title/i);
    await user.clear(title);
    await user.type(title, "OS Quiz (Revised)");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(db.requests.find((r) => r.method === "PUT")?.body).toEqual({ title: "OS Quiz (Revised)", duration: 15, totalMarks: 5 }));
    expect(db.requests.find((r) => r.method === "PUT")!.path).toBe("/api/exams/2");
  });

  it("deletes an examination after confirmation", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/admin/exams/2", { as: "ADMIN" });
    await user.click(await screen.findByRole("button", { name: /^delete$/i }));
    const dialog = await screen.findByRole("alertdialog");
    expect(db.requests.some((r) => r.method === "DELETE")).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: "Delete examination" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/exams"));
    expect(db.requests.find((r) => r.method === "DELETE")!.path).toBe("/api/exams/2");
    expect(db.exams.map((e) => e.examId)).toEqual([1]);
  });

  it("treats the service's 500 for a missing exam as not found", async () => {
    renderApp("/admin/exams/999", { as: "ADMIN" });
    expect(await screen.findByText("Examination not found")).toBeInTheDocument();
  });
});

describe("administrator: question bank", () => {
  it("shows correct answers and creates a question", async () => {
    const user = userEvent.setup();
    renderApp("/admin/question-bank?exam=1", { as: "ADMIN" });
    expect(await screen.findByText("Which structure is LIFO?")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Correct answer").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: /add question/i })[0]);
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Question"), "What does FIFO stand for?");
    for (const [k, v] of [["A", "First In, First Out"], ["B", "Fast Input File Output"], ["C", "First Input, Final Output"], ["D", "File In, File Out"]]) {
      await user.type(within(dialog).getByLabelText(`Option ${k}`), v);
    }
    await user.click(within(dialog).getByRole("button", { name: "Save question" }));
    expect(await within(dialog).findByText("Select the correct answer")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Mark option A as correct" }));
    await user.clear(within(dialog).getByLabelText("Marks"));
    await user.type(within(dialog).getByLabelText("Marks"), "2");
    await user.click(within(dialog).getByRole("button", { name: "Save question" }));
    await waitFor(() => expect(db.requests.some((r) => r.method === "POST" && r.path === "/api/exams/1/questions")).toBe(true));
    expect(db.requests.find((r) => r.method === "POST" && r.path === "/api/exams/1/questions")!.body).toEqual({
      questionText: "What does FIFO stand for?",
      optionA: "First In, First Out",
      optionB: "Fast Input File Output",
      optionC: "First Input, Final Output",
      optionD: "File In, File Out",
      correctAnswer: "A",
      marks: 2,
    });
    expect(await screen.findByText("What does FIFO stand for?")).toBeInTheDocument();
  });
});

describe("administrator: submissions and evaluations", () => {
  const seed = () => {
    db.submissions.push(
      { submissionId: 501, examId: 1, studentId: 204118, answers: '{"v":1,"answers":{"11":"B","12":"A"}}', submittedAt: "2026-11-28T10:00:00.000001" },
      { submissionId: 502, examId: 2, studentId: 377902, answers: '{"v":1,"answers":{}}', submittedAt: "2026-11-28T11:00:00" },
    );
    db.evaluations.push({ evaluationId: 901, submissionId: 501, score: 85, resultStatus: "PASS" });
  };

  it("lists submissions with evaluation status and pending state", async () => {
    seed();
    renderApp("/admin/submissions", { as: "ADMIN" });
    const r1 = (await screen.findByText("SUB-0501")).closest("tr")!;
    await waitFor(() => expect(within(r1).getByText("Pass")).toBeInTheDocument());
    expect(within(r1).getByText("85")).toBeInTheDocument();
    const r2 = screen.getByText("SUB-0502").closest("tr")!;
    expect(within(r2).getByText("Pending")).toBeInTheDocument();
  });

  it("inspects a submission and reviews answers against the bank", async () => {
    seed();
    renderApp("/admin/submissions/501", { as: "ADMIN" });
    expect(await screen.findByText("Answer review")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("5 / 10")).toBeInTheDocument());
    expect(db.requests.some((r) => r.path === "/api/submissions/501")).toBe(true);
    expect(db.requests.some((r) => r.path === "/api/evaluations/submission/501")).toBe(true);
  });

  it("lists evaluations and opens a record via GET /evaluations/{id}", async () => {
    seed();
    const user = userEvent.setup();
    renderApp("/admin/evaluations", { as: "ADMIN" });
    const row = (await screen.findByText("EV-0901")).closest("tr")!;
    await user.click(within(row).getByRole("button", { name: /view/i }));
    expect(await screen.findByText("Evaluation #901")).toBeInTheDocument();
    await waitFor(() => expect(db.requests.some((r) => r.path === "/api/evaluations/901")).toBe(true));
    expect(screen.queryByRole("button", { name: /create evaluation/i })).not.toBeInTheDocument();
  });
});
