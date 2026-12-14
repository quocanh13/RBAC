import { useCallback, useEffect, useRef, useState } from "react";
import { api, can, getToken, setToken } from "./api";
import type { IconName } from "./components/Icon";
import { Icon } from "./components/Icon";
import { LoginPage } from "./components/LoginPage";
import { MyProfile } from "./components/MyProfile";
import { RolesPage } from "./components/RolesPage";
import { Toast } from "./components/Toast";
import { UsersPage } from "./components/UsersPage";
import type { Me, ToastInfo, ToastType } from "./types";
import { initials } from "./utils";

type TabKey = "users" | "roles" | "me";

interface TabDef {
  key: TabKey;
  label: string;
  icon: IconName;
}

function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [checking, setChecking] = useState<boolean>(() => !!getToken());
  const [tab, setTab] = useState<TabKey>("users");
  const [toast, setToast] = useState<ToastInfo | null>(null);

  const toastTimer = useRef<number | undefined>(undefined);
  const toastSeq = useRef(0);

  const notify = useCallback((type: ToastType, text: string) => {
    setToast({ id: ++toastSeq.current, type, text });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const loadMe = useCallback(async (): Promise<Me> => {
    const { data } = await api.get<Me>("/me");
    setMe(data);
    return data;
  }, []);

  // Còn token trong sessionStorage (F5 trang) -> thử lấy lại /me.
  useEffect(() => {
    if (!getToken()) return;
    (async () => {
      try {
        await loadMe();
      } catch {
        // Interceptor đã xử lý 401 (xóa token + chuyển về màn hình đăng nhập).
      } finally {
        setChecking(false);
      }
    })();
  }, [loadMe]);

  // 401 -> về màn hình đăng nhập; 403 -> tải lại /me để đồng bộ quyền.
  useEffect(() => {
    const onExpired = () => {
      setMe(null);
      notify("error", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    };
    const onForbidden = () => {
      (async () => {
        try {
          await loadMe();
        } catch {
          // Không tải lại được hồ sơ: interceptor sẽ xử lý 401 nếu token hết hạn.
        }
      })();
    };

    window.addEventListener("auth:expired", onExpired);
    window.addEventListener("auth:forbidden", onForbidden);
    return () => {
      window.removeEventListener("auth:expired", onExpired);
      window.removeEventListener("auth:forbidden", onForbidden);
    };
  }, [loadMe, notify]);

  const logout = () => {
    setToken(null);
    setMe(null);
    setTab("users");
    notify("success", "Đã đăng xuất.");
  };

  if (checking) {
    return (
      <div className="splash">
        <span className="spinner spinner-large" />
        <p>Đang tải phiên đăng nhập…</p>
      </div>
    );
  }

  const tabs: TabDef[] = [];
  if (can(me, "users:read")) {
    tabs.push({ key: "users", label: "Người dùng", icon: "users" });
  }
  if (can(me, "roles:read")) {
    tabs.push({ key: "roles", label: "Vai trò", icon: "shield" });
  }
  if (me) {
    tabs.push({ key: "me", label: "Hồ sơ của tôi", icon: "user" });
  }

  const current: TabKey | undefined = tabs.some((item) => item.key === tab)
    ? tab
    : tabs[0]?.key;

  return (
    <div className="app-shell">
      {!me ? (
        <LoginPage onLoggedIn={loadMe} />
      ) : (
        <>
          <header className="topbar">
            <div className="brand">
              <span className="brand-logo">
                <Icon name="shield" size={24} />
              </span>
              <div>
                <h1>Quản lý Người dùng &amp; Phân quyền</h1>
                <p className="muted small">Hệ thống phân quyền theo vai trò (RBAC)</p>
              </div>
            </div>

            <div className="account">
              <span className="avatar">{initials(me.fullName)}</span>
              <div className="account-info">
                <span className="account-name">{me.fullName}</span>
                <span className="muted small">{me.email}</span>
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
              <button type="button" className="btn btn-ghost" onClick={logout}>
                <Icon name="logout" size={17} /> Đăng xuất
              </button>
            </div>
          </header>

          <nav className="tabs" role="tablist" aria-label="Khu vực quản trị">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={current === item.key}
                className={current === item.key ? "tab active" : "tab"}
                onClick={() => setTab(item.key)}
              >
                <Icon name={item.icon} size={16} />
                {item.label}
              </button>
            ))}
          </nav>

          <main className="content">
            {current === "users" && <UsersPage me={me} notify={notify} />}
            {current === "roles" && (
              <RolesPage me={me} notify={notify} reloadMe={loadMe} />
            )}
            {current === "me" && <MyProfile me={me} />}
          </main>

          <footer className="app-footer">
            Bài tập Fullstack RBAC · IT4409 · Quyền được kiểm tra lại ở mỗi request
          </footer>
        </>
      )}

      {toast && (
        <Toast key={toast.id} toast={toast} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

export default App;
