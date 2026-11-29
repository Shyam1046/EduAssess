import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { setUnauthorizedHandler } from "@/services/api/client";
import { login as loginRequest, register as registerRequest, userFromToken } from "@/services/auth/authService";
import { tokenStorage } from "@/services/auth/tokenStorage";
import type { LoginRequest, RegisterRequest } from "@/types/api";
import type { AuthUser } from "@/types/domain";

type LogoutReason = "manual" | "expired" | "rejected";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest, remember: boolean) => Promise<AuthUser>;
  register: (payload: RegisterRequest, remember?: boolean) => Promise<AuthUser>;
  logout: (reason?: LogoutReason) => void;
  /** Set when the last session ended involuntarily; shown on the login screen. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function initialUser(): AuthUser | null {
  const token = tokenStorage.get();
  if (!token) return null;
  const user = userFromToken(token);
  if (!user) tokenStorage.clear();
  return user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const loggingOut = useRef(false);

  const logout = useCallback(
    (reason: LogoutReason = "manual") => {
      if (loggingOut.current) return;
      loggingOut.current = true;
      tokenStorage.clear();
      queryClient.cancelQueries();
      queryClient.clear();
      setUser(null);
      if (reason === "expired") setSessionNotice("Your session expired. Please sign in again. Any examination answers in progress are saved on this device.");
      if (reason === "rejected") setSessionNotice("Your session is no longer valid. Please sign in again.");
      if (reason === "manual") toast.success("You've been signed out.");
      queueMicrotask(() => (loggingOut.current = false));
    },
    [queryClient],
  );

  const login = useCallback(async (credentials: LoginRequest, remember: boolean) => {
    const { token, user: next } = await loginRequest(credentials);
    tokenStorage.set(token, remember);
    setSessionNotice(null);
    setUser(next);
    return next;
  }, []);

  const register = useCallback(async (payload: RegisterRequest, remember = false) => {
    const { token, user: next } = await registerRequest(payload);
    tokenStorage.set(token, remember);
    setSessionNotice(null);
    setUser(next);
    return next;
  }, []);

  // Any 401 from a protected endpoint ends the session.
  useEffect(() => {
    setUnauthorizedHandler((reason) => logout(reason));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Proactively log out when the token's exp is reached.
  useEffect(() => {
    if (!user) return;
    const ms = user.expiresAt - Date.now() - 5_000;
    if (ms <= 0) {
      logout("expired");
      return;
    }
    const id = window.setTimeout(() => logout("expired"), Math.min(ms, 2_147_000_000));
    return () => window.clearTimeout(id);
  }, [user, logout]);

  // Keep tabs in sync: signing out in one tab signs out the others.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "eduassess.token" && e.newValue === null && user) {
        setUser(null);
        queryClient.clear();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      login,
      register,
      logout,
      sessionNotice,
      clearSessionNotice: () => setSessionNotice(null),
    }),
    [user, login, register, logout, sessionNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
