import { BarChart3, BookOpenCheck, ClipboardCheck, ClipboardList, FileStack, GraduationCap, History, LayoutDashboard, LibraryBig, type LucideIcon } from "lucide-react";
import type { Role } from "@/types/domain";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

export const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { label: "Overview", to: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Examinations", to: "/admin/exams", icon: FileStack },
    { label: "Question Bank", to: "/admin/question-bank", icon: LibraryBig },
    { label: "Submissions", to: "/admin/submissions", icon: ClipboardList },
    { label: "Evaluations", to: "/admin/evaluations", icon: ClipboardCheck },
  ],
  STUDENT: [
    { label: "Dashboard", to: "/student/dashboard", icon: LayoutDashboard },
    { label: "Available Exams", to: "/student/exams", icon: BookOpenCheck },
    { label: "My Examinations", to: "/student/attempts", icon: History },
    { label: "Results", to: "/student/results", icon: BarChart3 },
  ],
};

export const SEGMENT_LABELS: Record<string, string> = {
  admin: "Admin",
  student: "Student",
  dashboard: "Dashboard",
  exams: "Examinations",
  "question-bank": "Question Bank",
  submissions: "Submissions",
  evaluations: "Evaluations",
  attempts: "My Examinations",
  results: "Results",
  instructions: "Instructions",
  attempt: "Attempt",
};

export const PORTAL_ICON: Record<Role, LucideIcon> = { ADMIN: LayoutDashboard, STUDENT: GraduationCap };
