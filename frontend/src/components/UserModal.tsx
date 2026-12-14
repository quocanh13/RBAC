import { useState } from "react";
import type { FormEvent } from "react";
import { api, can, isApiError } from "../api";
import type { Me, Notify, Role, User } from "../types";
import {
  EMAIL_RE,
  PASSWORD_RE,
  PHONE_RE,
  missingPermissions,
} from "../utils";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

interface UserModalProps {
  user: User | null;
  roles: Role[];
  me: Me;
  notify: Notify;
  onClose: () => void;
  onSaved: () => void;
}

interface UserFormState {
  email: string;
  fullName: string;
  phone: string;
  password: string;
  roleIds: string[];
}

type TextField = "email" | "fullName" | "phone" | "password";

export function UserModal({
  user,
  roles,
  me,
  notify,
  onClose,
  onSaved,
}: UserModalProps) {
  const isNew = user === null;
  const canAssign = can(me, "roles:assign");

  const [form, setForm] = useState<UserFormState>({
    email: user?.email ?? "",
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    password: "",
    roleIds: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const setField = (field: TextField, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const toggleRole = (roleId: string) => {
    setForm((prev) => ({
      ...prev,
      roleIds: prev.roleIds.includes(roleId)
        ? prev.roleIds.filter((id) => id !== roleId)
        : [...prev.roleIds, roleId],
    }));
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    const email = form.email.trim();
    const fullName = form.fullName.trim();
    const phone = form.phone.trim();

    if (!email) next.email = "Email không được để trống.";
    else if (!EMAIL_RE.test(email)) next.email = "Email không đúng định dạng.";

    if (!fullName) next.fullName = "Họ tên không được để trống.";
    else if (fullName.length < 2)
      next.fullName = "Họ tên phải có ít nhất 2 ký tự.";
    else if (fullName.length > 100)
      next.fullName = "Họ tên tối đa 100 ký tự.";

    if (phone && !PHONE_RE.test(phone))
      next.phone = "Số điện thoại theo định dạng E.164, ví dụ +84912345678.";

    if (isNew) {
      if (!form.password) next.password = "Mật khẩu không được để trống.";
      else if (!PASSWORD_RE.test(form.password))
        next.password =
          "Tối thiểu 8 ký tự, gồm chữ hoa, chữ số và ký tự đặc biệt.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const applyServerErrors = (error: unknown) => {
    if (!isApiError(error)) {
      notify("error", "Đã có lỗi xảy ra. Vui lòng thử lại.");
      return;
    }

    const fieldErrors: Record<string, string> = {};
    for (const detail of error.details) {
      if (detail.field) fieldErrors[detail.field] = detail.message;
    }
    if (error.code === "EMAIL_ALREADY_EXISTS") {
      fieldErrors.email = error.message;
    }

    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) {
      notify("error", error.message);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !validate()) return;

    const clean = {
      email: form.email.trim().toLowerCase(),
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || null,
    };

    setSaving(true);
    try {
      if (isNew) {
        const body: {
          email: string;
          fullName: string;
          phone: string | null;
          password: string;
          roleIds?: string[];
        } = { ...clean, password: form.password };
        if (canAssign && form.roleIds.length > 0) {
          body.roleIds = form.roleIds;
        }
        await api.post("/users", body);
        notify("success", "Đã tạo người dùng.");
      } else {
        // PATCH: chỉ gửi những trường thực sự thay đổi.
        const changes: Record<string, unknown> = {};
        if (clean.email !== user.email.toLowerCase()) changes.email = clean.email;
        if (clean.fullName !== user.fullName) changes.fullName = clean.fullName;
        if (clean.phone !== (user.phone ?? null)) changes.phone = clean.phone;

        if (Object.keys(changes).length === 0) {
          onClose();
          return;
        }
        await api.patch(`/users/${user.id}`, changes);
        notify("success", "Đã cập nhật người dùng.");
      }
      onSaved();
    } catch (err) {
      applyServerErrors(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isNew ? "Thêm người dùng" : "Sửa người dùng"}
      subtitle={isNew ? "Tạo tài khoản mới trong hệ thống" : user.email}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={saving}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="user-form"
            className="btn btn-primary"
            disabled={saving}
          >
            {saving ? (
              <>
                <span className="spinner spinner-small" /> Đang lưu…
              </>
            ) : (
              <>
                <Icon name="check" size={17} /> Lưu
              </>
            )}
          </button>
        </>
      }
    >
      <form id="user-form" className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="user-email">
            Email <span className="required">*</span>
          </label>
          <input
            id="user-email"
            type="email"
            value={form.email}
            onChange={(event) => setField("email", event.target.value)}
            placeholder="ten@sis.hust.edu.vn"
            autoComplete="off"
            aria-invalid={!!errors.email}
            disabled={saving}
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="field">
          <label htmlFor="user-fullname">
            Họ tên <span className="required">*</span>
          </label>
          <input
            id="user-fullname"
            type="text"
            value={form.fullName}
            onChange={(event) => setField("fullName", event.target.value)}
            placeholder="Nguyễn Văn A"
            autoComplete="off"
            aria-invalid={!!errors.fullName}
            disabled={saving}
          />
          {errors.fullName && (
            <span className="field-error">{errors.fullName}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="user-phone">Số điện thoại</label>
          <input
            id="user-phone"
            type="tel"
            value={form.phone}
            onChange={(event) => setField("phone", event.target.value)}
            placeholder="+84912345678"
            autoComplete="off"
            aria-invalid={!!errors.phone}
            disabled={saving}
          />
          {errors.phone ? (
            <span className="field-error">{errors.phone}</span>
          ) : (
            <span className="hint">Không bắt buộc · định dạng E.164</span>
          )}
        </div>

        {isNew && (
          <div className="field">
            <label htmlFor="user-password">
              Mật khẩu <span className="required">*</span>
            </label>
            <input
              id="user-password"
              type="password"
              value={form.password}
              onChange={(event) => setField("password", event.target.value)}
              placeholder="Tối thiểu 8 ký tự, có chữ hoa, số, ký tự đặc biệt"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              disabled={saving}
            />
            {errors.password ? (
              <span className="field-error">{errors.password}</span>
            ) : (
              <span className="hint">
                Ví dụ: Init@2026 (chữ hoa, chữ số, ký tự đặc biệt)
              </span>
            )}
          </div>
        )}

        {isNew && canAssign && (
          <div className="field">
            <span className="field-label">Vai trò</span>
            {roles.length === 0 ? (
              <span className="hint">Chưa tải được danh sách vai trò.</span>
            ) : (
              <>
                <div className="check-list">
                  {roles.map((role) => {
                    const missing = missingPermissions(role, me.permissions);
                    const disabled = missing.length > 0;
                    return (
                      <label
                        key={role.id}
                        className={disabled ? "check disabled" : "check"}
                        title={
                          disabled
                            ? `Vượt quá quyền của bạn: ${missing.join(", ")}`
                            : role.code
                        }
                      >
                        <input
                          type="checkbox"
                          checked={form.roleIds.includes(role.id)}
                          disabled={disabled || saving}
                          onChange={() => toggleRole(role.id)}
                        />
                        <span className="check-text">
                          <span className="check-title">{role.name}</span>
                          <span className="check-note">
                            {role.code} · {role.permissions.length} quyền
                            {disabled && " — vượt quyền của bạn"}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <span className="hint">
                  Không chọn vai trò nào: người dùng mới nhận vai trò Thành viên.
                </span>
              </>
            )}
          </div>
        )}

        {isNew && !canAssign && (
          <div className="notice">
            <Icon name="info" size={17} />
            <span>
              Bạn không có quyền gán vai trò. Người dùng mới sẽ nhận vai trò Thành
              viên.
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
}
