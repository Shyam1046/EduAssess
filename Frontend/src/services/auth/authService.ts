import { post } from "@/services/api/client";
import { ApiError } from "@/services/api/errors";
import type { LoginRequest, LoginResponse, RegisterRequest } from "@/types/api";
import type { AuthUser, Role } from "@/types/domain";
import { decodeJwt, isExpired } from "./jwt";
import { resolveStudentId } from "./identity";

const ROLES: Role[] = ["ADMIN", "STUDENT"];

/** Builds the UI's view of the user from a token. Returns null for unusable tokens. */
export function userFromToken(token: string, now = Date.now()): AuthUser | null {
  const payload = decodeJwt(token);
  if (!payload || isExpired(payload, now)) return null;
  const role = typeof payload.role === "string" ? (payload.role.toUpperCase() as Role) : null;
  if (!role || !ROLES.includes(role) || !payload.sub) return null;
  return {
    username: payload.sub,
    role,
    studentId: role === "STUDENT" ? resolveStudentId(payload) : null,
    expiresAt: (payload.exp as number) * 1000,
  };
}

/** POST /api/auth/login → { token }. auth-service returns 401 with an empty body on bad credentials. */
export async function login(credentials: LoginRequest): Promise<{ token: string; user: AuthUser }> {
  try {
    const { token } = await post<LoginResponse>("/api/auth/login", credentials);
    const user = token ? userFromToken(token) : null;
    if (!token || !user) {
      throw new ApiError("unknown", "The authentication service returned a token this app can't use (missing role or already expired).");
    }
    return { token, user };
  } catch (e) {
    if (e instanceof ApiError && e.kind === "unauthorized") {
      throw new ApiError("unauthorized", "Incorrect username or password.", 401);
    }
    throw e;
  }
}

/** POST /api/auth/register → { token }. Creates a STUDENT account and signs in immediately. */
export async function register(payload: RegisterRequest): Promise<{ token: string; user: AuthUser }> {
  const { token } = await post<LoginResponse>("/api/auth/register", payload);
  const user = token ? userFromToken(token) : null;
  if (!token || !user) {
    throw new ApiError("unknown", "Registration succeeded, but the authentication service returned an unusable token.");
  }
  return { token, user };
}
