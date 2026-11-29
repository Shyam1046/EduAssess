import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderApp } from "@/test/renderApp";
import { API, db, makeToken, server } from "@/test/server";

async function signIn(username: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Username"), username);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: /sign in/i }));
  return user;
}

describe("authentication", () => {
  it("signs an administrator in and routes to the admin dashboard", async () => {
    const { router } = renderApp("/login");
    await signIn("admin", "admin123");
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/dashboard"));
    expect(await screen.findByRole("heading", { name: /, Administrator$/ })).toBeInTheDocument();
    const login = db.requests.find((r) => r.path === "/api/auth/login")!;
    expect(login.body).toEqual({ username: "admin", password: "admin123" });
    expect(login.auth).toBeNull();
  });

  it("routes a student to the student dashboard", async () => {
    const { router } = renderApp("/login");
    await signIn("student", "student123");
    await waitFor(() => expect(router.state.location.pathname).toBe("/student/dashboard"));
    expect(await screen.findByText("Welcome back!")).toBeInTheDocument();
  });

  it("shows an error for invalid credentials and keeps the username", async () => {
    const { router } = renderApp("/login");
    await signIn("admin", "nope");
    expect(await screen.findByText("Incorrect username or password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toHaveValue("admin");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(router.state.location.pathname).toBe("/login");
  });

  it("validates empty fields without calling the API", async () => {
    renderApp("/login");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /sign in/i }));
    expect(await screen.findByText("Enter your username")).toBeInTheDocument();
    expect(db.requests.filter((r) => r.path === "/api/auth/login")).toHaveLength(0);
  });

  it("reports network failures", async () => {
    server.use(http.post(`${API}/auth/login`, () => HttpResponse.error()));
    renderApp("/login");
    await signIn("admin", "admin123");
    expect(await screen.findByText(/unable to connect to EduAssess/i)).toBeInTheDocument();
  });

  it("blocks a student from administrator pages", async () => {
    const { router } = renderApp("/admin/exams", { as: "STUDENT" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/forbidden"));
    expect(screen.getByText(/isn't available to your role/)).toBeInTheDocument();
  });

  it("redirects unauthenticated users to login", async () => {
    const { router } = renderApp("/student/results");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("discards an expired stored token", async () => {
    const { router } = renderApp("/admin/dashboard", { token: makeToken("admin", "ADMIN", -60) });
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("sends the bearer token and logs out when the API returns 401", async () => {
    server.use(http.get(`${API}/exams`, () => new HttpResponse(null, { status: 401 })));
    const { router } = renderApp("/admin/exams", { as: "ADMIN" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect((await screen.findAllByText(/session expired/i)).length).toBeGreaterThan(0);
  });

  it("attaches Authorization: Bearer to protected requests", async () => {
    renderApp("/admin/exams", { as: "ADMIN" });
    await screen.findByText("Data Structures Mid-Term");
    const exams = db.requests.find((r) => r.path === "/api/exams")!;
    expect(exams.auth).toMatch(/^Bearer /);
  });
});
