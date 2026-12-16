import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import { BagIcon, HeartIcon, MenuIcon, MoonIcon, SunIcon, UserIcon, XIcon } from "./Icons.jsx";

export function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme, cartSummary, openCart, wishlistItems, showToast } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const handleLogout = () => {
    setDrawerOpen(false);
    logout();
    showToast("Logged out successfully");
    navigate("/");
  };

  return (
    <>
      <header className="site-header">
        <div className="announcement-bar">
          <div className="wrap announcement-inner">
            <span>DISCOVER YOUR STYLE. DEFINE YOUR LOOK.</span>
            <span className="announcement-sep" aria-hidden="true">·</span>
            <span>COMPLIMENTARY SHIPPING OVER ₹2,500 · COD · UPI · CARDS · NET BANKING</span>
          </div>
        </div>

        <div className="wrap header-inner">
          <div className="header-left">
            <button
              type="button"
              className="sidebar-trigger-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <MenuIcon size={19} />
            </button>
            <Link to="/" className="logo">
              StyleHub
            </Link>
          </div>

          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
              Home
            </NavLink>
            <NavLink to="/shop" className={({ isActive }) => (isActive ? "active" : "")}>
              Shop
            </NavLink>
            <NavLink to="/shop?gender=Men" className="">
              Men
            </NavLink>
            <NavLink to="/shop?gender=Women" className="">
              Women
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/orders" className={({ isActive }) => (isActive ? "active" : "")}>
                My Orders
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={({ isActive }) => (isActive ? "active admin-nav-pill" : "admin-nav-pill")}>
                Admin
              </NavLink>
            )}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              {theme === "light" ? <MoonIcon size={16} /> : <SunIcon size={16} />}
              <span className="theme-label">{theme === "light" ? "Dark" : "Light"}</span>
            </button>

            <Link to="/wishlist" className="icon-pill-btn" aria-label={`Wishlist (${wishlistItems.length})`} title="Wishlist">
              <HeartIcon size={16} filled={wishlistItems.length > 0} />
              {wishlistItems.length > 0 && <span className="mini-badge">{wishlistItems.length}</span>}
            </Link>

            {isAuthenticated ? (
              <>
                <Link
                  to="/account"
                  className="account-status"
                  title={user.fullName}
                  aria-label={`Account (${user.username})`}
                >
                  <UserIcon size={15} />
                  <span className="account-label">Hi, {user.username}</span>
                </Link>
                <button type="button" className="header-logout" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" className="account-status" aria-label="Log in">
                <UserIcon size={15} />
                <span className="account-label">Log in</span>
              </Link>
            )}

            <button
              type="button"
              className="cart-toggle"
              onClick={openCart}
              aria-label={`Open shopping bag (${cartSummary.itemCount} items)`}
            >
              <BagIcon size={16} />
              <span className="bag-label">Bag</span>
              <span className="cart-count">{cartSummary.itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      <div
        className={`sidebar-overlay${drawerOpen ? " open" : ""}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden={!drawerOpen}
      />
      <aside className={`site-sidebar${drawerOpen ? " open" : ""}`} aria-hidden={!drawerOpen}>
        <div className="sidebar-top">
          <span className="logo">StyleHub</span>
          <button
            type="button"
            className="sidebar-close-circle"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            <XIcon size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <Link to="/" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            HOME
          </Link>
          <Link to="/shop" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            ALL SHOP PIECES
          </Link>
          <Link to="/shop?category=jackets-outerwear" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            JACKETS & OUTERWEAR
          </Link>
          <Link to="/shop?gender=Men" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            MEN&apos;S EDIT
          </Link>
          <Link to="/shop?gender=Women" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            WOMEN&apos;S EDIT
          </Link>
          <Link to="/wishlist" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            WISHLIST ({wishlistItems.length})
          </Link>
          <Link to="/cart" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
            SHOPPING BAG ({cartSummary.itemCount})
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/orders" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
                MY ORDERS
              </Link>
              <Link to="/account" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
                MY PROFILE
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
                LOGIN
              </Link>
              <Link to="/register" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
                REGISTER
              </Link>
            </>
          )}
          {isAdmin && (
            <Link to="/admin" className="sidebar-link" onClick={() => setDrawerOpen(false)}>
              ADMIN DASHBOARD
            </Link>
          )}
        </nav>

        <div className="sidebar-foot">
          {isAuthenticated && (
            <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
              Log out ({user.username})
            </button>
          )}
          <button type="button" className="sidebar-theme-btn" onClick={toggleTheme}>
            {theme === "light" ? <MoonIcon size={15} /> : <SunIcon size={15} />}
            <span>Switch to {theme === "light" ? "Dark" : "Light"} Mode</span>
          </button>
        </div>
      </aside>
    </>
  );
}
