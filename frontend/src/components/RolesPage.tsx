import { useCallback, useEffect, useState } from "react";
import { api, can, isApiError } from "../api";
import type {
  Me,
  Notify,
  PageMeta,
  PagedResponse,
  Permission,
  Role,
  TotalResponse,
} from "../types";
import { Icon } from "./Icon";
import { Pagination } from "./Pagination";
import { RoleModal } from "./RoleModal";

interface RolesPageProps {
  me: Me;
  notify: Notify;
  reloadMe: () => Promise<Me>;
}

export function RolesPage({ me, notify, reloadMe }: RolesPageProps) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [meta, setMeta] = useState<PageMeta>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [catalog, setCatalog] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Role | null | undefined>(undefined);

  const canReadCatalog = can(me, "permissions:read");

  // Debounce tìm kiếm 400ms.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit,
        sort: "name",
      };
      if (search) params.q = search;

      const { data } = await api.get<PagedResponse<Role>>("/roles", { params });
      setRoles(data.data);
      setMeta(data.meta);
      if (page > data.meta.totalPages) setPage(data.meta.totalPages);
    } catch (err) {
      notify(
        "error",
        isApiError(err) ? err.message : "Không tải được danh sách vai trò.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, notify]);

  useEffect(() => {
    // fetchRoles bật cờ loading khi bắt đầu -> tải danh sách theo bộ lọc/trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchRoles();
  }, [fetchRoles]);

  // Danh mục quyền cho modal (tải song song với danh sách vai trò).
  useEffect(() => {
    if (!canReadCatalog) return;
    let active = true;

    (async () => {
      try {
        const { data } = await api.get<TotalResponse<Permission>>("/permissions");
        if (active) setCatalog(data.data);
      } catch (err) {
        if (active) {
          notify(
            "error",
            isApiError(err) ? err.message : "Không tải được danh mục quyền.",
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [canReadCatalog, notify]);

  const changeLimit = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const deleteRole = async (role: Role) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa vai trò "${role.name}" (${role.code})?`,
    );
    if (!confirmed) return;

    try {
      await api.delete(`/roles/${role.id}`);
      notify("success", `Đã xóa vai trò "${role.name}".`);
      if (roles.length === 1 && page > 1) setPage(page - 1);
      else await fetchRoles();
    } catch (err) {
      if (isApiError(err)) {
        notify("error", err.message);
        if (err.status === 404) await fetchRoles();
      } else {
        notify("error", "Không xóa được vai trò.");
      }
    }
  };

  const handleSaved = async () => {
    setEditing(undefined);
    await fetchRoles();
    // Quyền của chính người đang đăng nhập có thể vừa thay đổi.
    try {
      await reloadMe();
    } catch {
      // Interceptor xử lý 401; các lỗi khác không chặn thao tác đã thành công.
    }
  };

  return (
    <section className="panel">
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Tìm theo tên hoặc mã vai trò…"
            aria-label="Tìm kiếm vai trò"
          />
          {searchInput && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearchInput("")}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <div className="toolbar-spacer" />

        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => void fetchRoles()}
          title="Tải lại danh sách"
          aria-label="Tải lại danh sách"
          disabled={loading}
        >
          <Icon name="refresh" size={17} />
        </button>

        {can(me, "roles:create") && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing(null)}
          >
            <Icon name="plus" size={17} /> Thêm vai trò
          </button>
        )}
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Tên</th>
              <th>Quyền</th>
              <th className="col-count">Người dùng</th>
              <th>Loại</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading && roles.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="table-loading">
                    <span className="spinner" /> Đang tải dữ liệu…
                  </div>
                </td>
              </tr>
            ) : roles.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty">
                    <Icon name="shield" size={28} />
                    <p>Không có vai trò phù hợp.</p>
                  </div>
                </td>
              </tr>
            ) : (
              roles.map((role) => (
                <tr key={role.id}>
                  <td>
                    <code className="code-chip">{role.code}</code>
                  </td>
                  <td>
                    <span className="user-name">{role.name}</span>
                    {role.description && (
                      <div className="cell-sub">{role.description}</div>
                    )}
                  </td>
                  <td>
                    {role.permissions.length ? (
                      <div className="badges">
                        {role.permissions.map((permission) => (
                          <span key={permission} className="badge permission">
                            {permission}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">Không có quyền</span>
                    )}
                  </td>
                  <td className="col-count">
                    <span className="user-count">
                      <Icon name="users" size={15} /> {role.userCount}
                    </span>
                  </td>
                  <td>
                    <span
                      className={role.isSystem ? "badge system" : "badge custom"}
                    >
                      {role.isSystem ? "Hệ thống" : "Tùy chỉnh"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      {can(me, "roles:update") && (
                        <button
                          type="button"
                          className="btn btn-action"
                          onClick={() => setEditing(role)}
                        >
                          <Icon name="edit" size={15} /> Sửa
                        </button>
                      )}
                      {can(me, "roles:delete") && !role.isSystem && (
                        <button
                          type="button"
                          className="btn btn-action danger"
                          onClick={() => void deleteRole(role)}
                        >
                          <Icon name="trash" size={15} /> Xóa
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={meta.page}
        limit={limit}
        totalItems={meta.totalItems}
        totalPages={meta.totalPages}
        onPageChange={(nextPage) => setPage(Math.max(1, nextPage))}
        onLimitChange={changeLimit}
      />

      {editing !== undefined && (
        <RoleModal
          role={editing}
          catalog={catalog}
          catalogReady={canReadCatalog}
          me={me}
          notify={notify}
          onClose={() => setEditing(undefined)}
          onSaved={handleSaved}
        />
      )}
    </section>
  );
}
