import axios from "axios";
import type { AxiosError } from "axios";
import type { Me } from "./types";

/**
 * Chỉ cần đổi API_BASE (hoặc đặt VITE_API_BASE trong .env) khi kiểm thử với
 * mock server của giảng viên.
 */
const configuredBase = (import.meta.env.VITE_API_BASE as string | undefined)?.trim();

export const API_BASE = (configuredBase || "http://localhost:3001/api/v1").replace(
  /\/+$/,
  "",
);

const TOKEN_KEY = "rbac_token";

export const getToken = (): string | null => sessionStorage.getItem(TOKEN_KEY);

export const setToken = (token: string | null): void => {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
};

export interface ErrorDetail {
  field?: string;
  issue?: string;
  message: string;
}

interface ServerErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: ErrorDetail[];
  };
}

/** Lỗi đã được chuẩn hóa: mọi component chỉ cần đọc status/code/message/details. */
export class ApiError extends Error {
  status: number;
  code: string;
  details: ErrorDetail[];

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const isApiError = (error: unknown): error is ApiError =>
  error instanceof ApiError;

export const api = axios.create({ baseURL: API_BASE, timeout: 10000 });

// Request interceptor: tự gắn Bearer token cho MỌI request.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

// Response interceptor: chuẩn hóa lỗi + xử lý 401/403 tập trung.
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ServerErrorBody>) => {
    if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
      return Promise.reject(new ApiError(0, "CANCELLED", "Yêu cầu đã bị hủy."));
    }

    if (!error.response) {
      const timedOut = error.code === "ECONNABORTED";
      return Promise.reject(
        new ApiError(
          0,
          "NETWORK_ERROR",
          timedOut
            ? "Máy chủ phản hồi quá lâu. Vui lòng thử lại."
            : "Không kết nối được máy chủ (kiểm tra server, mạng hoặc CORS).",
        ),
      );
    }

    const { status, data } = error.response;
    const url = error.config?.url ?? "";
    const isLoginRequest = url.endsWith("/auth/tokens");

    if (status === 401 && !isLoginRequest) {
      setToken(null);
      // App lắng nghe sự kiện này để quay về màn hình đăng nhập.
      window.dispatchEvent(new Event("auth:expired"));
    }

    if (status === 403 && !isLoginRequest && getToken()) {
      // 403 có thể do quyền vừa bị thay đổi -> App tải lại /me để đồng bộ.
      window.dispatchEvent(new Event("auth:forbidden"));
    }

    return Promise.reject(
      new ApiError(
        status,
        data?.error?.code || `HTTP_${status}`,
        data?.error?.message || `Lỗi ${status}`,
        data?.error?.details ?? [],
      ),
    );
  },
);

/** Kiểm tra quyền phía giao diện (chỉ để ẩn/hiện chức năng). */
export const can = (me: Me | null, permission: string): boolean =>
  !!me && me.permissions.includes(permission);

export const sameId = (a: string, b: string): boolean => String(a) === String(b);
