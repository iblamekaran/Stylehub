import React, { useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { useStore } from "../context/StoreContext.jsx";

export function Footer() {
  const { showToast } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const { data } = await apiClient.post("/newsletter/subscribe", { email: email.trim() });
      showToast(data.message || "Subscribed!", "success");
      setEmail("");
    } catch (err) {
      showToast(getApiError(err, "Could not subscribe."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <span className="logo">StyleHub</span>
          <p className="footer-tagline">
            Discover Your Style. Define Your Look. Considered everyday clothing built around
            natural fibres and structured silhouettes.
          </p>
          <div className="payment-badges">
            <span>COD</span>
            <span>UPI</span>
            <span>Cards</span>
            <span>Net Banking</span>
          </div>
        </div>

        <div className="footer-col">
          <h4>Shop</h4>
          <Link to="/shop">All Pieces</Link>
          <Link to="/shop?section=new">New Arrivals</Link>
          <Link to="/shop?section=trending">Trending Now</Link>
          <Link to="/shop?gender=Men">Men</Link>
          <Link to="/shop?gender=Women">Women</Link>
        </div>

        <div className="footer-col">
          <h4>Account</h4>
          <Link to="/account">My Profile</Link>
          <Link to="/orders">My Orders</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/cart">Shopping Bag</Link>
        </div>

        <div className="footer-col">
          <h4>Studio Newsletter</h4>
          <p className="footer-news-copy">
            Receive new edit releases and limited batch restocks.
          </p>
          <form className="footer-news-form" onSubmit={handleSubscribe}>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="Newsletter email"
            />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Joining..." : "Join"}
            </button>
          </form>
        </div>
      </div>

      <div className="wrap footer-bottom">
        <span>© 2026 StyleHub Clothing Studio · Chitkara University FEE + DBMS Project</span>
        <span>All prices in INR (₹) · MySQL 8.0 + Express + React</span>
      </div>
    </footer>
  );
}
