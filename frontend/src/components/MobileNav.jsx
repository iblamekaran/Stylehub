import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import { BagIcon, HeartIcon, SearchIcon, UserIcon } from "./Icons.jsx";

export function MobileNav() {
  const { isAuthenticated } = useAuth();
  const { cartSummary, openCart } = useStore();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      <NavLink to="/" end className={({ isActive }) => `mobile-tab-btn${isActive ? " active" : ""}`}>
        <span>Home</span>
      </NavLink>
      <NavLink to="/shop" className={({ isActive }) => `mobile-tab-btn${isActive ? " active" : ""}`}>
        <SearchIcon size={16} />
        <span>Shop</span>
      </NavLink>
      <NavLink to="/wishlist" className={({ isActive }) => `mobile-tab-btn${isActive ? " active" : ""}`}>
        <HeartIcon size={16} />
        <span>Saved</span>
      </NavLink>
      <NavLink to={isAuthenticated ? "/account" : "/login"} className={({ isActive }) => `mobile-tab-btn${isActive ? " active" : ""}`}>
        <UserIcon size={16} />
        <span>{isAuthenticated ? "Account" : "Login"}</span>
      </NavLink>
      <button type="button" className="mobile-tab-btn" onClick={openCart}>
        <span className="mobile-bag-icon-wrap">
          <BagIcon size={16} />
          {cartSummary.itemCount > 0 && <span className="mobile-bag-dot">{cartSummary.itemCount}</span>}
        </span>
        <span>Bag</span>
      </button>
    </nav>
  );
}
