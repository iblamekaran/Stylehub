import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { useStore } from "../context/StoreContext.jsx";
import { formatDateTime, formatINR } from "../utils/format.js";

export function OrdersPage() {
  const { showToast } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/orders");
      setOrders(data.orders || []);
    } catch (err) {
      setError(getApiError(err, "Unable to load your orders."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleCancel = async (orderId) => {
    setBusyId(orderId);
    try {
      const { data } = await apiClient.post(`/orders/${orderId}/cancel`);
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? data.order : o)));
      showToast("Order cancelled and stock restored.", "success");
    } catch (err) {
      showToast(getApiError(err, "Could not cancel order."), "error");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="wrap page-state-box">
        <p className="loading-state">Loading your orders...</p>
      </div>
    );
  }

  return (
    <section className="wrap section-pad">
      <div className="section-head-row">
        <div>
          <p className="eyebrow">ORDER HISTORY &amp; TRACKING</p>
          <h1 className="section-title">My Orders ({orders.length})</h1>
        </div>
        <Link to="/shop" className="btn btn-outline">
          Continue Shopping
        </Link>
      </div>

      {error && <div className="error-card"><p>{error}</p></div>}

      {orders.length === 0 ? (
        <div className="catalog-empty">
          <p>You have not placed any orders yet.</p>
          <Link to="/shop" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="orders-stack">
          {orders.map((ord) => {
            const canCancel = ord.orderStatus === "PENDING" || ord.orderStatus === "CONFIRMED";
            return (
              <article key={ord.orderId} className="order-card-full">
                <div className="order-card-head">
                  <div>
                    <strong>{ord.orderNumber}</strong>
                    <span className="order-date"> · Placed {formatDateTime(ord.placedAt)}</span>
                  </div>
                  <div className="order-badges-inline">
                    <span className={`status-pill status-${ord.orderStatus.toLowerCase()}`}>
                      {ord.orderStatus}
                    </span>
                    <span className="order-pill">
                      {ord.transaction?.paymentMethod} · {ord.transaction?.paymentStatus}
                    </span>
                    <strong className="order-total">{formatINR(ord.totalAmount)}</strong>
                  </div>
                </div>

                <div className="order-items-mini">
                  {ord.items.map((item) => (
                    <div key={item.orderItemId} className="order-item-chip">
                      <img src={item.imageUrl} alt={item.productName} />
                      <div>
                        <strong>{item.productName}</strong>
                        <span>
                          {item.size} · {item.color} × {item.quantity} · {formatINR(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="order-card-foot">
                  <span>
                    Deliver to: {ord.city}, {ord.state} — {ord.pincode}
                  </span>
                  <div className="order-card-actions">
                    <Link to={`/orders/${ord.orderId}`} className="btn btn-outline btn-sm">
                      View Details &amp; Track
                    </Link>
                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        disabled={busyId === ord.orderId}
                        onClick={() => handleCancel(ord.orderId)}
                      >
                        {busyId === ord.orderId ? "Cancelling..." : "Cancel Order"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
