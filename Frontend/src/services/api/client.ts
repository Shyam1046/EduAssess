import axios, { type AxiosRequestConfig } from "axios";
import { env } from "@/config/env";
import { tokenStorage } from "@/services/auth/tokenStorage";
import { toApiError } from "./errors";

/**
 * The single HTTP client. Every request goes to the API Gateway (port 8000),
 * which strips the "/api" prefix and load-balances to services via Eureka.
 */
export const http = axios.create({
  timeout: 20_000,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

type UnauthorizedHandler = (reason: "expired" | "rejected") => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** The AuthProvider registers itself here so 401s anywhere trigger a logout. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

const PUBLIC_PATHS = ["/api/auth/login", "/api/auth/register"];

http.interceptors.request.use((config) => {
  config.baseURL = env.apiBaseUrl;
  const isPublic = PUBLIC_PATHS.some((p) => config.url?.startsWith(p));
  if (!isPublic) {
    const token = tokenStorage.get();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error);
    const url: string | undefined = error?.config?.url;
    const isPublic = PUBLIC_PATHS.some((p) => url?.startsWith(p));
    if (apiError.kind === "unauthorized" && !isPublic) {
      onUnauthorized?.(tokenStorage.get() ? "expired" : "rejected");
    }
    return Promise.reject(apiError);
  },
);

export async function get<T>(url: string, config?: AxiosRequestConfig) {
  const res = await http.get<T>(url, config);
  return res.data;
}
export async function post<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const res = await http.post<T>(url, body, config);
  return res.data;
}
export async function put<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const res = await http.put<T>(url, body, config);
  return res.data;
}
export async function del<T>(url: string, config?: AxiosRequestConfig) {
  const res = await http.delete<T>(url, config);
  return res.data;
}
