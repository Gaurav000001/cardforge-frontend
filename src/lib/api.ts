import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import { API_BASE_URL } from "./env";

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/signup",
  "/auth/invites",
];

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

export async function refreshAccessToken(): Promise<string> {
  const response = await api.post<{ data: { accessToken: string } }>(
    "/auth/refresh",
  );

  accessToken = response.data.data.accessToken;

  return accessToken;
}

export function refreshOnce(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    const url = config?.url ?? "";
    const isAuthEndpoint = AUTH_ENDPOINTS_WITHOUT_REFRESH.some((path) =>
      url.startsWith(path),
    );

    if (
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !isAuthEndpoint
    ) {
      config._retry = true;

      try {
        const token = await refreshOnce();
        config.headers.Authorization = `Bearer ${token}`;

        return api.request(config);
      } catch {
        accessToken = null;
        window.dispatchEvent(new Event("auth:expired"));
      }
    }

    return Promise.reject(error);
  },
);

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ message?: string }>;
  };
}

export function apiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ErrorBody | undefined;
    const details = body?.error?.details
      ?.map((detail) => detail.message)
      .filter(Boolean);

    if (details && details.length > 0) {
      return details.join(" ");
    }

    if (body?.error?.message) {
      return body.error.message;
    }

    if (error.code === "ERR_NETWORK") {
      return "Cannot reach the server. Make sure the backend is running.";
    }
  }

  return fallback;
}

export function apiErrorCode(error: unknown): string | undefined {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as ErrorBody | undefined)?.error?.code;
  }

  return undefined;
}

export function attachmentUrl(id: number): string {
  return `${API_BASE_URL}/attachments/${id}`;
}
