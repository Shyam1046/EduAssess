import { lazy, Suspense, useState } from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { RedirectIfAuthenticated, RequireRole, RootRedirect } from "./guards";
import LoginPage from "@/pages/auth/LoginPage";
import RegisterPage from "@/pages/auth/RegisterPage";
import { ForbiddenPage, NotFoundPage, RouteErrorPage } from "@/pages/system/SystemPages";

// Route-level code splitting: admin and student bundles load independently,
// and the chart library only loads with dashboards/results.
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboardPage"));
const ExamsPage = lazy(() => import("@/pages/admin/ExamsPage"));
const ExamDetailPage = lazy(() => import("@/pages/admin/ExamDetailPage"));
const QuestionBankPage = lazy(() => import("@/pages/admin/QuestionBankPage"));
const SubmissionsPage = lazy(() => import("@/pages/admin/SubmissionsPage"));
const SubmissionDetailPage = lazy(() => import("@/pages/admin/SubmissionDetailPage"));
const EvaluationsPage = lazy(() => import("@/pages/admin/EvaluationsPage"));

const StudentDashboard = lazy(() => import("@/pages/student/StudentDashboardPage"));
const StudentExamsPage = lazy(() => import("@/pages/student/StudentExamsPage"));
const InstructionsPage = lazy(() => import("@/pages/student/InstructionsPage"));
const AttemptPage = lazy(() => import("@/pages/student/AttemptPage"));
const MyExaminationsPage = lazy(() => import("@/pages/student/MyExaminationsPage"));
const ResultsPage = lazy(() => import("@/pages/student/ResultsPage"));

function Lazy() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading…" />}>
      <Outlet />
    </Suspense>
  );
}

export const routes = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      { path: "/", element: <RootRedirect /> },
      { path: "/login", element: <RedirectIfAuthenticated><LoginPage /></RedirectIfAuthenticated> },
      { path: "/register", element: <RedirectIfAuthenticated><RegisterPage /></RedirectIfAuthenticated> },
      { path: "/forbidden", element: <ForbiddenPage /> },
      {
        path: "/admin",
        element: <RequireRole role="ADMIN"><AppShell role="ADMIN" /></RequireRole>,
        children: [
          {
            element: <Lazy />,
            children: [
              { index: true, element: <RootRedirect /> },
              { path: "dashboard", element: <AdminDashboard /> },
              { path: "exams", element: <ExamsPage /> },
              { path: "exams/:examId", element: <ExamDetailPage /> },
              { path: "question-bank", element: <QuestionBankPage /> },
              { path: "submissions", element: <SubmissionsPage /> },
              { path: "submissions/:submissionId", element: <SubmissionDetailPage /> },
              { path: "evaluations", element: <EvaluationsPage /> },
            ],
          },
        ],
      },
      {
        path: "/student/exams/:examId/attempt",
        element: <RequireRole role="STUDENT"><Lazy /></RequireRole>,
        children: [{ index: true, element: <AttemptPage /> }],
      },
      {
        path: "/student",
        element: <RequireRole role="STUDENT"><AppShell role="STUDENT" /></RequireRole>,
        children: [
          {
            element: <Lazy />,
            children: [
              { index: true, element: <RootRedirect /> },
              { path: "dashboard", element: <StudentDashboard /> },
              { path: "exams", element: <StudentExamsPage /> },
              { path: "exams/:examId/instructions", element: <InstructionsPage /> },
              { path: "attempts", element: <MyExaminationsPage /> },
              { path: "results", element: <ResultsPage /> },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export function AppRouter() {
  const [router] = useState(() => createBrowserRouter(routes));
  return <RouterProvider router={router} />;
}
