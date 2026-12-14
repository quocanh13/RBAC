// Các kiểu dữ liệu dùng chung, phản ánh đúng response của Backend.

export type UserStatus = "active" | "locked" | "deleted";

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  roles: RoleSummary[];
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Me extends User {
  /** Quyền hiệu lực (hợp của mọi vai trò), đã sắp xếp. */
  permissions: string[];
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  code: string;
  resource: string;
  action: string;
  description: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PagedResponse<T> {
  data: T[];
  meta: PageMeta;
}

export interface TotalResponse<T> {
  data: T[];
  meta: { totalItems: number };
}

export type ToastType = "success" | "error";

export type Notify = (type: ToastType, text: string) => void;

export interface ToastInfo {
  id: number;
  type: ToastType;
  text: string;
}
