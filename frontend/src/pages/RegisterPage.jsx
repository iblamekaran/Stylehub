import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../api/client.js";
import { EyeIcon, EyeOffIcon } from "../components/Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import {
  evaluateEmail,
  evaluatePassword,
  evaluateUsername,
  validatePhone,
  validatePincode,
} from "../utils/validation.js";

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useStore();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handlePincodeChange = async (val) => {
    const clean = val.replace(/\D/g, "").slice(0, 6);
    setPincode(clean);
    if (clean.length === 6) {
      try {
        const { data } = await apiClient.get(`/locations/${clean}`);
        if (data.known && data.location) {
          setCity(data.location.city || "");
          setStateName(data.location.state || "");
        }
      } catch {
        // Ignore lookup error
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const uCheck = evaluateUsername(username);
    if (!uCheck.isValid) return setError(uCheck.error);
    if (fullName.trim().length < 2) return setError("Enter your full name.");
    const eCheck = evaluateEmail(email);
    if (!eCheck.isValid) return setError(eCheck.error);
    if (phone) {
      const pErr = validatePhone(phone);
      if (pErr) return setError(pErr);
    }
    const pwCheck = evaluatePassword(password);
    if (!pwCheck.isValid) return setError(pwCheck.error);
    if (password !== confirmPassword) return setError("Passwords do not match.");
    if (pincode) {
      const pinErr = validatePincode(pincode);
      if (pinErr) return setError(pinErr);
      if (city.trim().length < 2 || stateName.trim().length < 2) {
        return setError("Enter city and state for your 6-digit pincode.");
      }
    }

    setSubmitting(true);
    const res = await register({
      username: username.trim(),
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      password,
      addressLine: addressLine.trim() || undefined,
      pincode: pincode.trim() || undefined,
      city: city.trim() || undefined,
      state: stateName.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    showToast(`Welcome to StyleHub, ${res.user.username}!`, "success");
    navigate("/", { replace: true });
  };

  return (
    <section className="wrap section-pad account">
      <div className="auth-layout auth-layout-single auth-layout-wide">
        <div className="auth-panel">
          <p className="eyebrow">JOIN STYLEHUB</p>
          <h1 className="section-title">Create Account</h1>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field-row">
              <div className="field">
                <label htmlFor="regUsername">Username *</label>
                <input
                  id="regUsername"
                  type="text"
                  required
                  placeholder="e.g. Aarav_26"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="regFullName">Full Name *</label>
                <input
                  id="regFullName"
                  type="text"
                  required
                  placeholder="Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="regEmail">Email Address *</label>
                <input
                  id="regEmail"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="regPhone">10-Digit Phone</label>
                <input
                  id="regPhone"
                  type="tel"
                  maxLength={10}
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="regPassword">Password *</label>
                <div className="password-input-wrap">
                  <input
                    id="regPassword"
                    type={showPw ? "text" : "password"}
                    required
                    placeholder="8–24 chars (Aa1@)"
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
              <div className="field">
                <label htmlFor="regConfirm">Confirm Password *</label>
                <input
                  id="regConfirm"
                  type={showPw ? "text" : "password"}
                  required
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="regAddress">Address Line (optional)</label>
              <input
                id="regAddress"
                type="text"
                placeholder="House/Hostel, street, landmark"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
              />
            </div>

            <div className="field-row three-col">
              <div className="field">
                <label htmlFor="regPin">6-Digit Pincode</label>
                <input
                  id="regPin"
                  type="text"
                  maxLength={6}
                  placeholder="140401"
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="regCity">City</label>
                <input
                  id="regCity"
                  type="text"
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="regState">State</label>
                <input
                  id="regState"
                  type="text"
                  placeholder="State"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
            </div>

            {error && <p className="form-status error" role="alert">{error}</p>}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="auth-switch-copy">
            Already registered? <Link to="/login">Sign in here</Link>
          </p>
        </div>

        {/* Hidden from customer UI; password, username, and pincode rules remain enforced on submit
        <aside className="auth-side-card">
          <div className="auth-side-head">
            <ShieldIcon size={20} />
            <h3>Password &amp; Data Rules</h3>
          </div>
          <ul className="auth-rules-summary">
            <li>Username: 4–30 characters, starts with a letter.</li>
            <li>Password: 8–24 chars with uppercase, lowercase, digit &amp; special symbol.</li>
            <li>Pincode normalizes city &amp; state via the 3NF <code>locations</code> table.</li>
          </ul>
        </aside>
        */}
      </div>
    </section>
  );
}
