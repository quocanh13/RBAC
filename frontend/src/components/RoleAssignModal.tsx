import { useState } from "react";
import { api, isApiError, sameId } from "../api";
import type { Me, Notify, Role, User } from "../types";
import { missingPermissions } from "../utils";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

interface RoleAssignModalProps {
  user: User;
  roles: Role[];
  me: Me;
  notify: Notify;
  onClose: () => void;
  onSaved: () => void;
}

interface AssignOperation {
  id: string;
  action: "gán" | "gỡ";
  run: () => Promise<unknown>;
}

export function RoleAssignModal({
  user,
  roles,
  me,
  notify,
  onClose,
  onSaved,
}: RoleAssignModalProps) {
  const initial = user.roles.map((role) => String(role.id));
  const [selected, setSelected] = useState<string[]>(initial);
  const [saving, setSaving] = useState(false);
  const isSelf = sameId(user.id, me.id);

  const toggle = (roleId: string) => {
    setSelected((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleSave = async () => {
    if (saving) return;

    const toAdd = selected.filter((id) => !initial.includes(id));
    const toRemove = initial.filter((id) => !selected.includes(id));

    const ops: AssignOperation[] = [
      ...toAdd.map((id) => ({
        id,
        action: "gán" as const,
        run: () => api.put(`/users/${user.id}/roles/${id}`),
      })),
      ...toRemove.map((id) => ({
        id,
        action: "gỡ" as const,
        run: () => api.delete(`/users/${user.id}/roles/${id}`),
      })),
    ];

    if (ops.length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    // Chờ TẤT CẢ request kết thúc, kể cả khi có request thất bại.
    const results = await Promise.allSettled(ops.map((op) => op.run()));
    setSaving(false);

    const failures = results
      .map((result, index) => ({ result, op: ops[index] }))
      .filter(
        (entry): entry is { result: PromiseRejectedResult; op: AssignOperation } =>
          entry.result.status === "rejected",
      )
      .map(({ result, op }) => {
        const roleName =
          roles.find((role) => sameId(role.id, op.id))?.name ?? op.id;
        const reason = isApiError(result.reason)
          ? result.reason.message
          : "Lỗi không xác định";
        return `Không thể ${op.action} "${roleName}": ${reason}`;
      });

    if (failures.length) {
      notify("error", failures.join(" "));
    } else {
      notify("success", `Đã cập nhật vai trò cho ${user.fullName}.`);
    }
    onSaved();
  };

  return (
    <Modal
      title={`Vai trò của ${user.fullName}`}
      subtitle={user.email}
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
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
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
      <div className="check-list">
        {roles.map((role) => {
          const id = String(role.id);
          const missing = missingPermissions(role, me.permissions);
          const lockedSelf = isSelf && initial.includes(id);
          const disabled = saving || missing.length > 0 || lockedSelf;

          return (
            <label
              key={id}
              className={disabled ? "check disabled" : "check"}
              title={
                missing.length
                  ? `Vượt quá quyền của bạn: ${missing.join(", ")}`
                  : undefined
              }
            >
              <input
                type="checkbox"
                checked={selected.includes(id)}
                disabled={disabled}
                onChange={() => toggle(id)}
              />
              <span className="check-text">
                <span className="check-title">
                  {role.name}{" "}
                  <span className="badge permission">
                    {role.permissions.length} quyền
                  </span>
                </span>
                <span className="check-note">
                  {role.code}
                  {missing.length > 0 && " — vượt quyền của bạn"}
                  {lockedSelf && " — không thể tự gỡ vai trò của mình"}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {isSelf && (
        <div className="notice">
          <Icon name="info" size={17} />
          <span>
            Bạn không thể tự gỡ những vai trò đang có của chính mình (BR-03).
          </span>
        </div>
      )}
    </Modal>
  );
}
