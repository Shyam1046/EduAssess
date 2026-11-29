import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import type { Role } from "@/types/domain";

export const HOME: Record<Role, string> = { ADMIN: "/admin/dashboard", STUDENT: "/student/dashboard" };

/**
 * UI-level guard only. The real enforcement is each service's Spring Security
 * config — hiding a page never makes an endpoint secure.
 */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.role !== role) return <Navigate to="/forbidden" replace state={{ attempted: location.pathname }} />;
  return <>{children}</>;
}

export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user) return <Navigate to={HOME[user.role]} replace />;
  return <>{children}</>;
}

export function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? HOME[user.role] : "/login"} replace />;
}
