import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext.jsx";
import { formatINR } from "../utils/format.js";

export function CartPage() {
  const { cartItems, cartSummary, cartLoading, updateCartQty, removeCartItem } = useStore();

  if (cartLoading) {
    return (
      <div className="wrap page-state-box">
        <p className="loading-state">Loading your MySQL shopping bag...</p>
      </div>
    );
  }

  return (
    <section className="wrap section-pad cart-page">
      <p className="eyebrow">DB-PERSISTED BAG</p>
      <h1 className="section-title">Shopping Bag ({cartSummary.itemCount})</h1>

      {cartItems.length === 0 ? (
        <div className="catalog-empty">
          <p>Your bag is currently empty.</p>
          <Link to="/shop" className="btn btn-primary">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <div className="checkout-block">
            <ul className="summary-list">
              {cartItems.map((item) => (
                <li key={item.cart_item_id} className="summary-item">
                  <img src={item.image_url} alt={item.product_name} className="summary-item-thumb" />
                  <div className="summary-item-info">
                    <Link to={`/product/${item.product_slug}`}>
                      <strong>{item.product_name}</strong>
                    </Link>
                    <span>
                      Size {item.size} · {item.color} · {formatINR(item.unit_price)} each (Stock:{" "}
                      {item.stock_qty})
                    </span>
                    <div className="summary-item-qty">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.cart_item_id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.stock_qty}
                        onClick={() => updateCartQty(item.cart_item_id, item.quantity + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="summary-remove"
                        onClick={() => removeCartItem(item.cart_item_id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <span className="summary-item-total">{formatINR(item.line_total)}</span>
                </li>
              ))}
            </ul>
          </div>

          <aside className="order-summary">
            <h3>Order Summary</h3>
            <div className="summary-breakdown">
              <div>
                <span>MRP Total</span>
                <span>{formatINR(cartSummary.mrpSubtotal)}</span>
              </div>
              {cartSummary.discountAmount > 0 && (
                <div>
                  <span>Product Discounts</span>
                  <span className="text-success">−{formatINR(cartSummary.discountAmount)}</span>
                </div>
              )}
              <div>
                <span>Subtotal</span>
                <span>{formatINR(cartSummary.subtotal)}</span>
              </div>
              <div>
                <span>Shipping</span>
                <span>
                  {cartSummary.shippingFee === 0 ? "Complimentary" : formatINR(cartSummary.shippingFee)}
                </span>
              </div>
            </div>
            <div className="summary-total">
              <span>Estimated Total</span>
              <span>{formatINR(cartSummary.totalAmount)}</span>
            </div>
            <Link to="/checkout" className="btn btn-primary btn-block">
              Proceed to Checkout
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}
