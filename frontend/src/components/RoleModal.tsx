import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { api, isApiError } from "../api";
import type { Me, Notify, Permission, Role } from "../types";
import { ROLE_CODE_RE, groupPermissions, resourceLabel } from "../utils";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

interface RoleModalProps {
  role: Role | null;
  catalog: Permission[];
  catalogReady: boolean;
  me: Me;
  notify: Notify;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function RoleModal({
  role,
  catalog,
  catalogReady,
  me,
  notify,
  onClose,
  onSaved,
}: RoleModalProps) {
  const isNew = role === null;
  const isSystem = !!role?.isSystem;
  const canEditPermissions = catalogReady && !isSystem;

  const [code, setCode] = useState(role?.code ?? "");
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [perms, setPerms] = useState<string[]>(() => [...(role?.permissions ?? [])]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => groupPermissions(catalog), [catalog]);

  const togglePermission = (permission: string) => {
    setPerms((prev) =>
      prev.includes(permission)
        ? prev.filter((item) => item !== permission)
        : [...prev, permission],
    );
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};

    if (isNew) {
      const cleanCode = code.trim();
      if (!cleanCode) next.code = "Mã vai trò không được để trống.";
      else if (!ROLE_CODE_RE.test(cleanCode))
        next.code =
          "3–50 ký tự, bắt đầu bằng chữ thường; chỉ gồm chữ thường, số và gạch nối.";
    }

    const cleanName = name.trim();
    if (!cleanName) next.name = "Tên vai trò không được để trống.";
    else if (cleanName.length < 2)
      next.name = "Tên vai trò phải có ít nhất 2 ký tự.";
    else if (cleanName.length > 100)
      next.name = "Tên vai trò tối đa 100 ký tự.";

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
      if (detail.field && ["code", "name", "description"].includes(detail.field)) {
        fieldErrors[detail.field] = detail.message;
      }
    }
    if (error.code === "ROLE_CODE_EXISTS") fieldErrors.code = error.message;

    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) notify("error", error.message);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !validate()) return;

    const cleanName = name.trim();
    const cleanDescription = description.trim() || null;

    setSaving(true);
    try {
      if (isNew) {
        await api.post("/roles", {
          code: code.trim(),
          name: cleanName,
          description: cleanDescription,
          permissions: perms,
        });
        notify("success", "Đã tạo vai trò.");
      } else {
        const changes: { name?: string; description?: string | null } = {};
        if (cleanName !== role.name) changes.name = cleanName;
        if (cleanDescription !== role.description)
          changes.description = cleanDescription;

        const permsChanged =
          perms.length !== role.permissions.length ||
          perms.some((permission) => !role.permissions.includes(permission));

        if (
          Object.keys(changes).length === 0 &&
          !(permsChanged && canEditPermissions)
        ) {
          onClose();
          return;
        }

        if (Object.keys(changes).length > 0) {
          await api.patch(`/roles/${role.id}`, changes);
        }
        if (permsChanged && canEditPermissions) {
          await api.put(`/roles/${role.id}/permissions`, { permissions: perms });
        }
        notify("success", "Đã cập nhật vai trò.");
      }
      await onSaved();
    } catch (err) {
      applyServerErrors(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isNew ? "Thêm vai trò" : "Sửa vai trò"}
      subtitle={
        isNew
          ? "Tạo vai trò tùy chỉnh và chọn bộ quyền"
          : `${role.code}${isSystem ? " · vai trò hệ thống" : ""}`
      }
      size="large"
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
            form="role-form"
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
      <form id="role-form" className="form" onSubmit={handleSubmit} noValidate>
        {isNew ? (
          <div className="field">
            <label htmlFor="role-code">
              Mã vai trò <span className="required">*</span>
            </label>
            <input
              id="role-code"
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="tro-giang"
              autoComplete="off"
              aria-invalid={!!errors.code}
              disabled={saving}
            />
            {errors.code ? (
              <span className="field-error">{errors.code}</span>
            ) : (
              <span className="hint">
                Chữ thường, số, gạch nối; không thể đổi sau khi tạo.
              </span>
            )}
          </div>
        ) : (
          <div className="readonly-row">
            <span className="muted">Mã vai trò</span>
            <code className="code-chip">{role.code}</code>
            {isSystem && <span className="badge system">Hệ thống</span>}
          </div>
        )}

        <div className="field">
          <label htmlFor="role-name">
            Tên vai trò <span className="required">*</span>
          </label>
          <input
            id="role-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Trợ giảng"
            autoComplete="off"
            aria-invalid={!!errors.name}
            disabled={saving}
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>

        <div className="field">
          <label htmlFor="role-description">Mô tả</label>
          <textarea
            id="role-description"
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Mô tả ngắn về vai trò (không bắt buộc)"
            disabled={saving}
          />
        </div>

        <div className="form-section">
          <div className="form-section-head">
            <span className="field-label">
              Quyền của vai trò{" "}
              <span className="count-pill">{perms.length} đã chọn</span>
            </span>
          </div>

          {isSystem && (
            <div className="notice">
              <Icon name="lock" size={17} />
              <span>Vai trò hệ thống không thể thay đổi bộ quyền.</span>
            </div>
          )}

          {!catalogReady && (
            <div className="notice warning">
              <Icon name="alertCircle" size={17} />
              <span>
                Bạn không có quyền xem danh mục quyền nên không thể chỉnh sửa bộ
                quyền.
              </span>
            </div>
          )}

          {catalogReady && catalog.length === 0 && (
            <p className="muted small">Chưa tải được danh mục quyền.</p>
          )}

          {groups.map(([resource, permissions]) => (
            <div key={resource} className="perm-group">
              <div className="perm-group-head">
                <span>{resourceLabel(resource)}</span>
                <span className="muted small">
                  {permissions.length} quyền
                </span>
              </div>
              <div className="perm-list">
                {permissions.map((permission) => {
                  const disabled =
                    saving ||
                    isSystem ||
                    !me.permissions.includes(permission.code);
                  const checked = perms.includes(permission.code);

                  return (
                    <label
                      key={permission.code}
                      className={disabled ? "check disabled" : "check"}
                      title={
                        !isSystem && !me.permissions.includes(permission.code)
                          ? "Bạn không có quyền này"
                          : permission.description
                      }
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => togglePermission(permission.code)}
                      />
                      <span className="check-text">
                        <span className="check-title">
                          <code className="perm-code">{permission.code}</code>
                          {!isSystem &&
                            !me.permissions.includes(permission.code) && (
                              <span className="check-note">
                                {" "}
                                — vượt quyền của bạn
                              </span>
                            )}
                        </span>
                        {permission.description && (
                          <span className="check-note">
                            {permission.description}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </form>
    </Modal>
  );
}
