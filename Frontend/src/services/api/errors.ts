import axios, { type AxiosError } from "axios";

export type ApiErrorKind =
  | "network"
  | "timeout"
  | "cancelled"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "server"
  | "unknown";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly path: string | null;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null, path: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.path = path;
  }
}

const DEFAULT_MESSAGES: Record<ApiErrorKind, string> = {
  network: "We're unable to connect to EduAssess right now. Check your connection and that the API gateway is running.",
  timeout: "The server took too long to respond. Please try again.",
  cancelled: "The request was cancelled.",
  unauthorized: "Your session has expired. Please sign in again.",
  forbidden: "You don't have permission to perform this action.",
  not_found: "The requested record could not be found.",
  conflict: "This change conflicts with the current state of the record.",
  validation: "Some of the submitted information is invalid.",
  server: "The server encountered an error while processing this request.",
  unknown: "Something went wrong. Please try again.",
};

export function messageFor(kind: ApiErrorKind) {
  return DEFAULT_MESSAGES[kind];
}

function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 400 || status === 422) return "validation";
  if (status === 503 || status === 502 || status === 504) return "network";
  if (status >= 500) return "server";
  return "unknown";
}

/** Converts anything thrown by axios (or otherwise) into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error)) return new ApiError("cancelled", messageFor("cancelled"));
  if (axios.isAxiosError(error)) {
    const err = error as AxiosError<{ message?: string; error?: string; path?: string }>;
    if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") return new ApiError("timeout", messageFor("timeout"));
    if (!err.response) return new ApiError("network", messageFor("network"));
    const { status, data } = err.response;
    const kind = kindFromStatus(status);
    // Spring Boot's default error body is {timestamp,status,error,path}; "message" is
    // usually stripped in production. Only surface it when it's genuinely informative.
    const serverMessage = typeof data?.message === "string" && data.message.trim() && data.message !== "No message available" ? data.message : null;
    return new ApiError(kind, serverMessage ?? messageFor(kind), status, data?.path ?? err.config?.url ?? null);
  }
  if (error instanceof Error) return new ApiError("unknown", error.message);
  return new ApiError("unknown", messageFor("unknown"));
}

export function isApiError(e: unknown, ...kinds: ApiErrorKind[]): e is ApiError {
  return e instanceof ApiError && (kinds.length === 0 || kinds.includes(e.kind));
}
