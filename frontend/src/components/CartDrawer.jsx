import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext.jsx";
import { formatINR } from "../utils/format.js";
import { TruckIcon, XIcon } from "./Icons.jsx";

export function CartDrawer() {
  const {
    isCartOpen,
    closeCart,
    cartItems,
    cartSummary,
    updateCartQty,
    removeCartItem,
  } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isCartOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isCartOpen, closeCart]);

  const threshold = cartSummary.freeShippingThreshold || 2500;
  const remaining = Math.max(0, threshold - cartSummary.subtotal);
  const progress = Math.min(100, Math.round((cartSummary.subtotal / threshold) * 100));

  return (
    <>
      <div
        className={`cart-overlay${isCartOpen ? " open" : ""}`}
        onClick={closeCart}
        aria-hidden={!isCartOpen}
      />
      <aside className={`cart-drawer${isCartOpen ? " open" : ""}`} aria-hidden={!isCartOpen}>
        <div className="cart-drawer-head">
          <div>
            <h3>Your bag</h3>
            <p className="cart-subhead">
              {cartSummary.itemCount} {cartSummary.itemCount === 1 ? "piece" : "pieces"} in MySQL bag
            </p>
          </div>
          <button type="button" className="cart-close" onClick={closeCart} aria-label="Close bag">
            <XIcon size={18} />
          </button>
        </div>

        <div className="shipping-meter">
          <div className="shipping-meter-text">
            <TruckIcon size={15} />
            <span>
              {cartSummary.subtotal === 0
                ? `Complimentary shipping above ${formatINR(threshold)}`
                : remaining === 0
                ? "You unlocked complimentary shipping!"
                : `Add ${formatINR(remaining)} more for free shipping`}
            </span>
          </div>
          <div className="shipping-bar">
            <div className="shipping-bar-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <ul className="cart-items">
          {cartItems.length === 0 ? (
            <li className="empty-bag-state">
              <p className="empty-msg">Your shopping bag is currently empty.</p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  closeCart();
                  navigate("/shop");
                }}
              >
                Explore catalog
              </button>
            </li>
          ) : (
            cartItems.map((entry) => (
              <li key={entry.cart_item_id} className="cart-item">
                <img src={entry.image_url} alt={entry.product_name} className="cart-item-thumb" />
                <div className="cart-item-details">
                  <div className="cart-item-top">
                    <div className="cart-item-name">{entry.product_name}</div>
                    <div className="cart-item-total">{formatINR(entry.line_total)}</div>
                  </div>
                  <div className="cart-item-meta">
                    Size {entry.size} · {entry.color} · {formatINR(entry.unit_price)} each
                  </div>
                  <div className="cart-item-controls">
                    <div className="qty-stepper compact">
                      <button
                        type="button"
                        className="qty-step-btn"
                        onClick={() => updateCartQty(entry.cart_item_id, entry.quantity - 1)}
                      >
                        −
                      </button>
                      <span className="qty-display">{entry.quantity}</span>
                      <button
                        type="button"
                        className="qty-step-btn"
                        disabled={entry.quantity >= entry.stock_qty}
                        onClick={() => updateCartQty(entry.cart_item_id, entry.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="cart-item-remove"
                      onClick={() => removeCartItem(entry.cart_item_id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>

        <div className="cart-drawer-foot">
          {cartSummary.discountAmount > 0 && (
            <div className="cart-total-row muted-row">
              <span>You save</span>
              <span className="text-success">−{formatINR(cartSummary.discountAmount)}</span>
            </div>
          )}
          <div className="cart-total-row">
            <span>Subtotal</span>
            <span>{formatINR(cartSummary.subtotal)}</span>
          </div>

          <div className="drawer-btn-pair">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                closeCart();
                navigate("/cart");
              }}
            >
              View Bag
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={cartItems.length === 0}
              onClick={() => {
                closeCart();
                navigate("/checkout");
              }}
            >
              Checkout
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
