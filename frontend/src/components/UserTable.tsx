import { can, sameId } from "../api";
import type { Me, User } from "../types";
import { statusLabel } from "../utils";
import { Icon } from "./Icon";

interface UserTableProps {
  users: User[];
  me: Me;
  offset: number;
  loading: boolean;
  onEdit: (user: User) => void;
  onAssign: (user: User) => void;
  onToggleLock: (user: User) => void;
  onDelete: (user: User) => void;
}

export function UserTable({
  users,
  me,
  offset,
  loading,
  onEdit,
  onAssign,
  onToggleLock,
  onDelete,
}: UserTableProps) {
  const canUpdate = can(me, "users:update");
  const canAssign = can(me, "roles:assign") && can(me, "roles:read");
  const canDelete = can(me, "users:delete");

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th className="col-index">STT</th>
            <th>Họ tên</th>
            <th>Email</th>
            <th>Vai trò</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {loading && users.length === 0 ? (
            <tr>
              <td colSpan={6}>
                <div className="table-loading">
                  <span className="spinner" /> Đang tải dữ liệu…
                </div>
              </td>
            </tr>
          ) : users.length === 0 ? (
            <tr>
              <td colSpan={6}>
                <div className="empty">
                  <Icon name="users" size={28} />
                  <p>Không có người dùng phù hợp.</p>
                </div>
              </td>
            </tr>
          ) : (
            users.map((user, index) => {
              const isSelf = sameId(user.id, me.id);
              const isLocked = user.status === "locked";

              return (
                <tr key={user.id} className={isSelf ? "row-self" : undefined}>
                  <td className="col-index">{offset + index + 1}</td>
                  <td>
                    <span className="user-name">{user.fullName}</span>
                    {isSelf && <span className="self-tag">(bạn)</span>}
                  </td>
                  <td className="cell-email">{user.email}</td>
                  <td>
                    {user.roles.length ? (
                      <div className="badges">
                        {user.roles.map((role) => (
                          <span key={role.id} className="badge role" title={role.code}>
                            {role.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${user.status}`}>
                      <span className={`status-dot ${user.status}`} />
                      {statusLabel(user.status)}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      {canUpdate && (
                        <button
                          type="button"
                          className="btn btn-action"
                          onClick={() => onEdit(user)}
                        >
                          <Icon name="edit" size={15} /> Sửa
                        </button>
                      )}
                      {canAssign && (
                        <button
                          type="button"
                          className="btn btn-action"
                          onClick={() => onAssign(user)}
                        >
                          <Icon name="key" size={15} /> Vai trò
                        </button>
                      )}
                      {canUpdate && (
                        <button
                          type="button"
                          className="btn btn-action"
                          onClick={() => onToggleLock(user)}
                          disabled={isSelf}
                          title={
                            isSelf
                              ? "Không thể tự khóa tài khoản của chính mình"
                              : undefined
                          }
                        >
                          <Icon name={isLocked ? "unlock" : "lock"} size={15} />
                          {isLocked ? "Mở khóa" : "Khóa"}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-action danger"
                          onClick={() => onDelete(user)}
                          disabled={isSelf}
                          title={
                            isSelf
                              ? "Không thể tự xóa tài khoản của chính mình"
                              : undefined
                          }
                        >
                          <Icon name="trash" size={15} /> Xóa
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
