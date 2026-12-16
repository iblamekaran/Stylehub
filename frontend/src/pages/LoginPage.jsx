import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EyeIcon, EyeOffIcon } from "../components/Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Please enter both your username/email and password.");
      return;
    }
    setSubmitting(true);
    const res = await login({ identifier: identifier.trim(), password });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showToast(`Welcome back, ${res.user.username}!`, "success");
    navigate(res.user.role === "admin" && redirectTo === "/" ? "/admin" : redirectTo, {
      replace: true,
    });
  };

  return (
    <section className="wrap section-pad account">
      <div className="auth-layout auth-layout-single">
        <div className="auth-panel">
          <p className="eyebrow">MEMBER ACCESS</p>
          <h1 className="section-title">Sign In</h1>
          <p className="auth-sub">Access your StyleHub bag, wishlist, and order tracking.</p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="loginIdentifier">Username or Email</label>
              <input
                id="loginIdentifier"
                type="text"
                required
                autoComplete="username"
                placeholder="Enter username or email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="loginPassword">Password</label>
              <div className="password-input-wrap">
                <input
                  id="loginPassword"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            {error && <p className="form-status error" role="alert">{error}</p>}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? "Signing in..." : "Log in"}
            </button>
          </form>

          <p className="auth-switch-copy">
            New to StyleHub? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
