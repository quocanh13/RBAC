import type { Me } from "../types";
import { formatDateTime, initials, resourceLabel } from "../utils";
import { Icon } from "./Icon";

interface MyProfileProps {
  me: Me;
}

export function MyProfile({ me }: MyProfileProps) {
  const grouped = new Map<string, string[]>();
  for (const permission of me.permissions) {
    const resource = permission.split(":")[0];
    const list = grouped.get(resource) ?? [];
    list.push(permission);
    grouped.set(resource, list);
  }

  return (
    <section className="panel profile">
      <div className="profile-head">
        <div className="avatar avatar-lg">{initials(me.fullName)}</div>
        <div>
          <h2>{me.fullName}</h2>
          <div className="badges">
            {me.roles.length ? (
              me.roles.map((role) => (
                <span key={role.id} className="badge role" title={role.code}>
                  {role.name}
                </span>
              ))
            ) : (
              <span className="badge">Chưa có vai trò</span>
            )}
          </div>
        </div>
      </div>

      <dl className="info-grid">
        <div>
          <dt>
            <Icon name="mail" size={14} /> Email
          </dt>
          <dd>{me.email}</dd>
        </div>
        <div>
          <dt>
            <Icon name="phone" size={14} /> Số điện thoại
          </dt>
          <dd>{me.phone || "—"}</dd>
        </div>
        <div>
          <dt>Trạng thái</dt>
          <dd>
            <span className="badge active">
              <span className="status-dot active" /> Hoạt động
            </span>
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="calendar" size={14} /> Đăng nhập lần cuối
          </dt>
          <dd>{formatDateTime(me.lastLoginAt)}</dd>
        </div>
      </dl>

      <div className="profile-section">
        <h3>
          Quyền hiệu lực
          <span className="count-pill">{me.permissions.length}</span>
        </h3>

        {me.permissions.length === 0 ? (
          <p className="muted">
            Tài khoản chưa được cấp quyền quản trị nào.
          </p>
        ) : (
          <div className="permission-groups">
            {[...grouped.entries()].map(([resource, permissions]) => (
              <div key={resource} className="permission-group">
                <span className="permission-group-label">
                  {resourceLabel(resource)}
                </span>
                <div className="badges">
                  {permissions.map((permission) => (
                    <span key={permission} className="badge permission">
                      {permission}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="hint">
          Quyền hiệu lực là hợp của tất cả vai trò và được kiểm tra lại từ cơ sở dữ
          liệu ở mỗi request.
        </p>
      </div>
    </section>
  );
}
