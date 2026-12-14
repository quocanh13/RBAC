import type { Permission, Role, UserStatus } from "./types";

export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const PHONE_RE = /^\+[1-9]\d{7,14}$/;
export const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
export const ROLE_CODE_RE = /^[a-z][a-z0-9-]{2,49}$/;

export const RESOURCE_LABELS: Record<string, string> = {
  users: "Người dùng",
  roles: "Vai trò",
  permissions: "Danh mục quyền",
};

export const resourceLabel = (resource: string): string =>
  RESOURCE_LABELS[resource] ?? resource;

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].charAt(0).toUpperCase();
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

export const statusLabel = (status: UserStatus): string => {
  if (status === "locked") return "Đã khóa";
  if (status === "deleted") return "Đã xóa";
  return "Hoạt động";
};

/** Những quyền của role mà người đang đăng nhập không có (dùng để disable checkbox). */
export const missingPermissions = (role: Role, held: string[]): string[] =>
  role.permissions.filter((permission) => !held.includes(permission));

/** Nhóm danh mục quyền theo resource: { users: [...], roles: [...] }. */
export function groupPermissions(
  catalog: Permission[],
): Array<[string, Permission[]]> {
  const groups = new Map<string, Permission[]>();
  for (const permission of catalog) {
    const list = groups.get(permission.resource) ?? [];
    list.push(permission);
    groups.set(permission.resource, list);
  }
  return [...groups.entries()];
}
