import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { useStore } from "../context/StoreContext.jsx";
import { formatDateTime, formatINR } from "../utils/format.js";

const STEPS = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

export function OrderDetailPage() {
  const { id } = useParams();
  const { showToast } = useStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const { data } = await apiClient.get(`/orders/${id}`);
        if (active) setOrder(data.order);
      } catch (err) {
        if (active) setError(getApiError(err, "Order not found."));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const { data } = await apiClient.post(`/orders/${order.orderId}/cancel`);
      setOrder(data.order);
      showToast("Order cancelled and stock restored.", "success");
    } catch (err) {
      showToast(getApiError(err, "Could not cancel order."), "error");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="wrap page-state-box">
        <p className="loading-state">Loading order details...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="wrap page-state-box">
        <div className="error-card">
          <h2>Order Unavailable</h2>
          <p>{error}</p>
          <Link to="/orders" className="btn btn-primary">
            Back to My Orders
          </Link>
        </div>
      </div>
    );
  }

  const currentIdx = STEPS.indexOf(order.orderStatus);
  const canCancel = order.orderStatus === "PENDING" || order.orderStatus === "CONFIRMED";

  return (
    <section className="wrap section-pad">
      <div className="section-head-row">
        <div>
          <p className="eyebrow">ORDER TRACKING</p>
          <h1 className="section-title">Order {order.orderNumber}</h1>
          <p className="order-date">Placed on {formatDateTime(order.placedAt)}</p>
        </div>
        <div className="account-header-actions">
          <Link to="/orders" className="btn btn-outline">
            All Orders
          </Link>
          {canCancel && (
            <button
              type="button"
              className="btn btn-danger-outline"
              disabled={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? "Cancelling..." : "Cancel Order"}
            </button>
          )}
        </div>
      </div>

      {/* Status Stepper */}
      {order.orderStatus === "CANCELLED" ? (
        <div className="cancelled-banner">
          <strong>Order Cancelled</strong> — Inventory quantities were restored and payment status is{" "}
          <strong>{order.transaction?.paymentStatus}</strong>.
        </div>
      ) : (
        <ol className="tracking-stepper">
          {STEPS.map((step, idx) => (
            <li
              key={step}
              className={`tracking-step${idx < currentIdx ? " done" : idx === currentIdx ? " current" : ""}`}
            >
              <span className="step-dot">{idx + 1}</span>
              <strong>{step}</strong>
            </li>
          ))}
        </ol>
      )}

      <div className="receipt-meta-grid">
        <div className="receipt-box">
          <span>Shipping Address</span>
          <strong>{order.recipientName}</strong>
          <small>
            {order.shippingAddress}, {order.city}, {order.state} — {order.pincode} · Phone:{" "}
            {order.recipientPhone}
          </small>
        </div>
        <div className="receipt-box">
          <span>Payment Transaction</span>
          <strong>
            {order.transaction?.paymentMethod} ({order.transaction?.paymentStatus})
          </strong>
          <small>
            Ref: {order.transaction?.paymentReference}
            {order.transaction?.paymentMeta ? ` · ${order.transaction.paymentMeta}` : ""}
          </small>
        </div>
        <div className="receipt-box">
          <span>Order Totals</span>
          <strong>{formatINR(order.totalAmount)}</strong>
          <small>
            MRP {formatINR(order.subtotal)} · Discount −{formatINR(order.discountAmount)} · Shipping{" "}
            {order.shippingFee === 0 ? "Free" : formatINR(order.shippingFee)}
          </small>
        </div>
      </div>

      <div className="account-card">
        <h3>Items Snapshot</h3>
        <ul className="summary-list">
          {order.items.map((item) => (
            <li key={item.orderItemId} className="summary-item">
              <img src={item.imageUrl} alt={item.productName} className="summary-item-thumb" />
              <div className="summary-item-info">
                <strong>{item.productName}</strong>
                <span>
                  Size {item.size} · {item.color} × {item.quantity} · Snapshot Price:{" "}
                  {formatINR(item.unitPrice)}
                  {item.discountPercent > 0 ? ` (${item.discountPercent}% off MRP ${formatINR(item.unitMrp)})` : ""}
                </span>
              </div>
              <div className="order-item-right">
                <span className="summary-item-total">{formatINR(item.lineTotal)}</span>
                {order.orderStatus === "DELIVERED" && (
                  <Link to={`/product/${item.productId}#reviews`} className="link-helper">
                    Write Review →
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
