import { useCallback, useEffect, useRef, useState } from "react";
import { api, can, isApiError } from "../api";
import type { Me, Notify, PageMeta, PagedResponse, Role, User } from "../types";
import { Icon } from "./Icon";
import { Pagination } from "./Pagination";
import { RoleAssignModal } from "./RoleAssignModal";
import { UserModal } from "./UserModal";
import { UserTable } from "./UserTable";

interface UsersPageProps {
  me: Me;
  notify: Notify;
}

export function UsersPage({ me, notify }: UsersPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PageMeta>({
    page: 1,
    limit: 5,
    totalItems: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [roleId, setRoleId] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<User | null | undefined>(undefined);
  const [assigning, setAssigning] = useState<User | null>(null);

  const requestSeq = useRef(0);

  // Tìm kiếm phía Backend, debounce 400ms.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit,
        sort: "-createdAt",
      };
      if (search.length >= 2) params.q = search;
      if (status) params.status = status;
      if (roleId) params.roleId = roleId;

      const { data } = await api.get<PagedResponse<User>>("/users", { params });
      if (seq !== requestSeq.current) return;

      setUsers(data.data);
      setMeta(data.meta);
      // Xóa dòng cuối của trang cuối -> tự lùi về trang trước.
      if (page > data.meta.totalPages) setPage(data.meta.totalPages);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      notify(
        "error",
        isApiError(err) ? err.message : "Không tải được danh sách người dùng.",
      );
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [page, limit, search, status, roleId, notify]);

  useEffect(() => {
    // fetchUsers bật cờ loading ngay khi bắt đầu -> chủ động tải lại danh sách.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchUsers();
  }, [fetchUsers]);

  // Danh sách vai trò cho bộ lọc và modal.
  useEffect(() => {
    if (!can(me, "roles:read") && !can(me, "roles:assign")) return;
    let active = true;

    (async () => {
      try {
        const { data } = await api.get<PagedResponse<Role>>("/roles", {
          params: { limit: 100, sort: "name" },
        });
        if (active) setRoles(data.data);
      } catch (err) {
        if (active) {
          notify(
            "error",
            isApiError(err) ? err.message : "Không tải được danh sách vai trò.",
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [me, notify]);

  const handleActionError = useCallback(
    (err: unknown) => {
      if (!isApiError(err)) {
        notify("error", "Đã có lỗi xảy ra. Vui lòng thử lại.");
        return;
      }
      notify("error", err.message);
      if (err.status === 404) void fetchUsers();
    },
    [notify, fetchUsers],
  );

  const changePage = (nextPage: number) => {
    setPage(Math.max(1, nextPage));
  };

  const changeLimit = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const changeStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const changeRole = (value: string) => {
    setRoleId(value);
    setPage(1);
  };

  const toggleLock = async (user: User) => {
    const nextStatus = user.status === "locked" ? "active" : "locked";
    try {
      await api.patch(`/users/${user.id}`, { status: nextStatus });
      notify(
        "success",
        nextStatus === "locked"
          ? `Đã khóa tài khoản ${user.fullName}.`
          : `Đã mở khóa tài khoản ${user.fullName}.`,
      );
      await fetchUsers();
    } catch (err) {
      handleActionError(err);
    }
  };

  const deleteUser = async (user: User) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa người dùng "${user.fullName}"?\nTài khoản sẽ bị xóa mềm và không thể đăng nhập.`,
    );
    if (!confirmed) return;

    try {
      await api.delete(`/users/${user.id}`);
      notify("success", `Đã xóa người dùng "${user.fullName}".`);
      if (users.length === 1 && page > 1) setPage(page - 1);
      else await fetchUsers();
    } catch (err) {
      handleActionError(err);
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
            placeholder="Tìm theo họ tên, email (tối thiểu 2 ký tự)…"
            aria-label="Tìm kiếm người dùng"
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

        <div className="select-box">
          <Icon name="filter" size={15} />
          <select
            value={status}
            onChange={(event) => changeStatus(event.target.value)}
            aria-label="Lọc theo trạng thái"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>

        {can(me, "roles:read") && (
          <div className="select-box">
            <Icon name="shield" size={15} />
            <select
              value={roleId}
              onChange={(event) => changeRole(event.target.value)}
              aria-label="Lọc theo vai trò"
            >
              <option value="">Tất cả vai trò</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="toolbar-spacer" />

        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => void fetchUsers()}
          title="Tải lại danh sách"
          aria-label="Tải lại danh sách"
          disabled={loading}
        >
          <Icon name="refresh" size={17} />
        </button>

        {can(me, "users:create") && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing(null)}
          >
            <Icon name="plus" size={17} /> Thêm người dùng
          </button>
        )}
      </div>

      <UserTable
        users={users}
        me={me}
        offset={(meta.page - 1) * meta.limit}
        loading={loading}
        onEdit={setEditing}
        onAssign={setAssigning}
        onToggleLock={(user) => void toggleLock(user)}
        onDelete={(user) => void deleteUser(user)}
      />

      <Pagination
        page={meta.page}
        limit={limit}
        totalItems={meta.totalItems}
        totalPages={meta.totalPages}
        onPageChange={changePage}
        onLimitChange={changeLimit}
      />

      {editing !== undefined && (
        <UserModal
          user={editing}
          roles={roles}
          me={me}
          notify={notify}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            void fetchUsers();
          }}
        />
      )}

      {assigning && (
        <RoleAssignModal
          user={assigning}
          roles={roles}
          me={me}
          notify={notify}
          onClose={() => setAssigning(null)}
          onSaved={() => {
            setAssigning(null);
            void fetchUsers();
          }}
        />
      )}
    </section>
  );
}
