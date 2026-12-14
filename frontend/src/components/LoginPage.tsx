import { useState } from "react";
import type { FormEvent } from "react";
import { api, setToken } from "../api";
import type { Me } from "../types";
import { EMAIL_RE } from "../utils";
import { Icon } from "./Icon";

interface LoginPageProps {
  onLoggedIn: () => Promise<Me>;
}

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Vui lòng nhập email và mật khẩu.");
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Email không đúng định dạng.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post<{
        tokenType: string;
        accessToken: string;
        expiresIn: number;
      }>("/auth/tokens", {
        grantType: "password",
        email: cleanEmail,
        password,
      });
      setToken(data.accessToken);
      await onLoggedIn();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Đăng nhập thất bại. Vui lòng thử lại.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-logo">
            <Icon name="shield" size={28} />
          </span>
          <h1>Quản lý Người dùng &amp; Phân quyền</h1>
          <p className="muted">Đăng nhập để tiếp tục vào hệ thống</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <div className="input-with-icon">
              <Icon name="mail" size={17} />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="ten@sis.hust.edu.vn"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={!!error}
                disabled={loading}
                autoFocus
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="login-password">Mật khẩu</label>
            <div className="input-with-icon">
              <Icon name="key" size={17} />
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={!!error}
                disabled={loading}
              />
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              <Icon name="alertCircle" size={18} />
              <span>{error}</span>
            </div>
          )}

          <button
            className="btn btn-primary btn-block"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner spinner-small" /> Đang đăng nhập…
              </>
            ) : (
              <>
                <Icon name="login" size={18} /> Đăng nhập
              </>
            )}
          </button>
        </form>

        <div className="login-demo">
          <p className="login-demo-title">Tài khoản admin dùng thử</p>
          <p className="login-demo-row">
            <span>Email:</span>
            <code>anh.nq235263@sis.hust.edu.vn</code>
          </p>
          <p className="login-demo-row">
            <span>Mật khẩu:</span>
            <code>Admin@2026</code>
          </p>
        </div>

        <p className="login-hint">
          Hệ thống phân quyền theo vai trò (RBAC) · Bài tập IT4409
        </p>
      </div>
    </div>
  );
}
