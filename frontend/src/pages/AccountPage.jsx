import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import { formatDate } from "../utils/format.js";
import { validatePhone, validatePincode } from "../utils/validation.js";

export function AccountPage() {
  const { user, isAdmin, updateProfile, logout } = useAuth();
  const { showToast, cartSummary, wishlistItems } = useStore();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
      setAddressLine(user.addressLine || "");
      setPincode(user.pincode || "");
      setCity(user.city || "");
      setStateName(user.state || "");
    }
  }, [user]);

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
    setStatus({ type: "", text: "" });
    if (fullName.trim().length < 2) {
      return setStatus({ type: "error", text: "Full name must be at least 2 characters." });
    }
    if (phone) {
      const pErr = validatePhone(phone);
      if (pErr) return setStatus({ type: "error", text: pErr });
    }
    if (pincode) {
      const pinErr = validatePincode(pincode);
      if (pinErr) return setStatus({ type: "error", text: pinErr });
    }

    setSaving(true);
    const res = await updateProfile({
      fullName: fullName.trim(),
      phone: phone.trim() || null,
      addressLine: addressLine.trim(),
      pincode: pincode.trim(),
      city: city.trim(),
      state: stateName.trim(),
    });
    setSaving(false);

    if (!res.ok) {
      return setStatus({ type: "error", text: res.error });
    }
    setStatus({ type: "success", text: "Profile & shipping location updated." });
    showToast("Profile updated", "success");
    return undefined;
  };

  if (!user) return null;

  return (
    <section className="wrap section-pad account">
      <div className="section-head-row">
        <div>
          <p className="eyebrow">MEMBER PROFILE</p>
          <h1 className="section-title">Welcome, {user.fullName}</h1>
          <p className="account-email">
            @{user.username} · {user.email} · Role: <strong>{user.role.toUpperCase()}</strong> ·
            Joined {formatDate(user.createdAt)}
          </p>
        </div>
        <div className="account-header-actions">
          {isAdmin && (
            <Link to="/admin" className="btn btn-primary">
              Open Admin Dashboard
            </Link>
          )}
          <button type="button" className="btn btn-outline" onClick={logout}>
            Log out
          </button>
        </div>
      </div>

      <div className="account-grid">
        <div className="account-card">
          <h3>Profile &amp; Saved Shipping Address</h3>
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="field-row">
              <div className="field">
                <label htmlFor="profName">Full Name</label>
                <input
                  id="profName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="profPhone">10-Digit Phone</label>
                <input
                  id="profPhone"
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="profAddr">Street Address</label>
              <textarea
                id="profAddr"
                rows="2"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House/Flat no., street, landmark"
              />
            </div>

            <div className="field-row three-col">
              <div className="field">
                <label htmlFor="profPin">6-Digit Pincode</label>
                <input
                  id="profPin"
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="profCity">City</label>
                <input
                  id="profCity"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="profState">State</label>
                <input
                  id="profState"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
            </div>

            {status.text && <p className={`form-status ${status.type}`}>{status.text}</p>}

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>

        <div className="account-card">
          <h3>Quick Shortcuts</h3>
          <div className="profile-shortcuts-grid">
            <Link to="/orders" className="shortcut-tile">
              <strong>My Orders</strong>
              <span>Track status, view invoices &amp; cancel orders</span>
            </Link>
            <Link to="/wishlist" className="shortcut-tile">
              <strong>Saved Wishlist ({wishlistItems.length})</strong>
              <span>Pieces saved for later</span>
            </Link>
            <Link to="/cart" className="shortcut-tile">
              <strong>Shopping Bag ({cartSummary.itemCount})</strong>
              <span>DB-synced bag ready for checkout</span>
            </Link>
            <Link to="/shop" className="shortcut-tile">
              <strong>Browse Catalog</strong>
              <span>Filter by category, gender, fabric &amp; fit</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
