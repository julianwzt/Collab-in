const RAW_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");

const TOKEN_KEY = "collabin_auth_token";
const USER_KEY = "collabin_auth_user";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredSession(token: string, user: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser<T>(): T | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, headers, body, ...rest } = options;
  const token = !skipAuth ? getStoredToken() : null;

  const mergedHeaders = new Headers(headers || {});
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (!isFormData && body && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...rest,
    headers: mergedHeaders,
    body,
  });

  const text = await res.text();
  let json: { status?: number; message?: string; details?: string; error?: string; data?: T } = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    if (!res.ok) {
      throw new ApiError(text || "Terjadi kesalahan pada server.", res.status);
    }
  }

  if (!res.ok) {
    const errMsg = json.message || json.details || json.error || `Request gagal (${res.status})`;
    if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
      // Only clear if token was actually invalid/expired on a protected route
      if (errMsg.toLowerCase().includes("token") || errMsg.toLowerCase().includes("authorization")) {
        clearStoredSession();
      }
    }
    throw new ApiError(errMsg, res.status);
  }

  return (json.data !== undefined ? json.data : (json as unknown)) as T;
}
