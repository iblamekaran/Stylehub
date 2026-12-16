import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, getApiError } from "../api/client.js";
import { CheckIcon, ShieldIcon } from "../components/Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useStore } from "../context/StoreContext.jsx";
import { formatINR } from "../utils/format.js";
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  validateCardDetails,
  validatePhone,
  validatePincode,
  validateUpiId,
} from "../utils/validation.js";

const PAYMENT_OPTIONS = [
  { id: "COD", name: "Cash on Delivery", sub: "Pay cash or UPI at your doorstep", badge: "COD" },
  { id: "UPI", name: "UPI (Simulated)", sub: "GPay, PhonePe, Paytm or UPI ID", badge: "Instant" },
  { id: "CARD", name: "Card (Simulated)", sub: "Visa, Mastercard, RuPay", badge: "Demo" },
  { id: "NETBANKING", name: "Net Banking (Simulated)", sub: "HDFC, ICICI, SBI, Axis, Kotak", badge: "Bank" },
];

const UPI_APPS = ["GPay", "PhonePe", "Paytm", "BHIM"];
const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra"];

export function CheckoutPage() {
  const { user } = useAuth();
  const { cartItems, cartSummary, refreshCart, showToast } = useStore();

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [upiApp, setUpiApp] = useState("GPay");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [bank, setBank] = useState("HDFC Bank");
  const [simulateFailure, setSimulateFailure] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (user) {
      setRecipientName((prev) => prev || user.fullName || user.username || "");
      setRecipientPhone((prev) => prev || user.phone || "");
      setShippingAddress((prev) => prev || user.addressLine || "");
      setPincode((prev) => prev || user.pincode || "");
      setCity((prev) => prev || user.city || "");
      setStateName((prev) => prev || user.state || "");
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

  const handleFillDemoCard = () => {
    setCardNumber("4532 8910 2245 4242");
    setCardName(recipientName || user?.fullName || "Arjun Verma");
    setExpiry("09/29");
    setCvv("842");
    setError("");
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");

    if (cartItems.length === 0) return setError("Your shopping bag is empty.");
    if (recipientName.trim().length < 2) return setError("Enter recipient full name.");
    const phoneErr = validatePhone(recipientPhone);
    if (phoneErr) return setError(phoneErr);
    if (shippingAddress.trim().length < 6) return setError("Enter complete street address.");
    const pinErr = validatePincode(pincode);
    if (pinErr) return setError(pinErr);
    if (city.trim().length < 2) return setError("Enter city name.");
    if (stateName.trim().length < 2) return setError("Enter state name.");

    if (!simulateFailure) {
      if (paymentMethod === "UPI") {
        const uErr = validateUpiId(upiId);
        if (uErr) return setError(uErr);
      } else if (paymentMethod === "CARD") {
        const cErr = validateCardDetails({ cardNumber, cardName, expiry, cvv });
        if (cErr) return setError(cErr);
      }
    }

    setSubmitting(true);
    try {
      // Step 1: Atomic MySQL place_order stored procedure inside transaction
      const { data: orderRes } = await apiClient.post("/orders", {
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        deliveryNote: deliveryNote.trim(),
        paymentMethod,
      });

      let finalOrder = orderRes.order;

      // Step 2: Simulated online payment authorization (rolls back order + stock if failed)
      if (paymentMethod !== "COD") {
        const paymentDetails =
          paymentMethod === "UPI"
            ? { upiApp, upiId: upiId.trim() }
            : paymentMethod === "CARD"
            ? { cardNumber, cardName, expiry, cvv }
            : { bank };

        const { data: simRes } = await apiClient.post("/payments/simulate", {
          orderId: finalOrder.orderId,
          paymentMethod,
          paymentDetails,
          simulateFailure,
        });
        finalOrder = simRes.order;
      }

      await refreshCart();
      setConfirmedOrder(finalOrder);
      showToast(`Order ${finalOrder.orderNumber} placed!`, "success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      await refreshCart();
      setError(getApiError(err, "Order could not be placed."));
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <section className="wrap section-pad checkout">
        <div className="receipt-card">
          <div className="receipt-head">
            <div className="receipt-check">
              <CheckIcon size={24} />
            </div>
            <div>
              <p className="eyebrow">ORDER RECORDED IN MYSQL</p>
              <h1>Thank you, {confirmedOrder.recipientName}</h1>
              <p className="receipt-sub">
                Order <strong>{confirmedOrder.orderNumber}</strong> · Status:{" "}
                <strong>{confirmedOrder.orderStatus}</strong>
              </p>
            </div>
          </div>

          <div className="receipt-meta-grid">
            <div className="receipt-box">
              <span>Payment Method</span>
              <strong>{confirmedOrder.transaction?.paymentMethod}</strong>
              <small>{confirmedOrder.transaction?.paymentMeta}</small>
            </div>
            <div className="receipt-box">
              <span>Payment Status</span>
              <strong>{confirmedOrder.transaction?.paymentStatus}</strong>
              <small>Ref: {confirmedOrder.transaction?.paymentReference}</small>
            </div>
            <div className="receipt-box">
              <span>Shipping To</span>
              <strong>
                {confirmedOrder.city}, {confirmedOrder.state} — {confirmedOrder.pincode}
              </strong>
              <small>{confirmedOrder.shippingAddress}</small>
            </div>
          </div>

          <div className="receipt-items">
            <h3>Purchased Snapshot</h3>
            <ul>
              {confirmedOrder.items.map((item) => (
                <li key={item.orderItemId} className="receipt-item-row">
                  <div className="receipt-item-left">
                    <img src={item.imageUrl} alt={item.productName} />
                    <div>
                      <strong>{item.productName}</strong>
                      <span>
                        Size {item.size} · {item.color} × {item.quantity} ({formatINR(item.unitPrice)} each)
                      </span>
                    </div>
                  </div>
                  <span>{formatINR(item.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <div className="receipt-totals">
              <div>
                <span>MRP Subtotal</span>
                <span>{formatINR(confirmedOrder.subtotal)}</span>
              </div>
              {confirmedOrder.discountAmount > 0 && (
                <div>
                  <span>Discounts</span>
                  <span className="text-success">−{formatINR(confirmedOrder.discountAmount)}</span>
                </div>
              )}
              <div>
                <span>Shipping</span>
                <span>
                  {confirmedOrder.shippingFee === 0 ? "Free" : formatINR(confirmedOrder.shippingFee)}
                </span>
              </div>
              <div className="receipt-grand">
                <span>Total Paid / Payable</span>
                <span>{formatINR(confirmedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="receipt-actions">
            <Link to={`/orders/${confirmedOrder.orderId}`} className="btn btn-primary">
              Track Order
            </Link>
            <Link to="/shop" className="btn btn-outline">
              Continue Shopping
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="wrap section-pad checkout">
      <p className="eyebrow">ATOMIC SERVER-VERIFIED CHECKOUT</p>
      <h1 className="section-title">Checkout &amp; Payment</h1>

      <div className="checkout-grid">
        <form className="checkout-form" onSubmit={handlePlaceOrder} noValidate>
          <div className="checkout-block">
            <h3>1. Delivery Address</h3>

            <div className="field-row">
              <div className="field">
                <label htmlFor="chkName">Recipient Full Name *</label>
                <input
                  id="chkName"
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="chkPhone">10-Digit Mobile *</label>
                <input
                  id="chkPhone"
                  type="tel"
                  maxLength={10}
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="chkAddr">Street Address *</label>
              <textarea
                id="chkAddr"
                rows="2"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="House/Flat/Hostel, street, landmark"
              />
            </div>

            <div className="field-row three-col">
              <div className="field">
                <label htmlFor="chkPin">6-Digit Pincode *</label>
                <input
                  id="chkPin"
                  type="text"
                  maxLength={6}
                  required
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder="140401"
                />
              </div>
              <div className="field">
                <label htmlFor="chkCity">City *</label>
                <input
                  id="chkCity"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="chkState">State *</label>
                <input
                  id="chkState"
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="chkNote">Delivery Instruction (optional)</label>
              <input
                id="chkNote"
                type="text"
                maxLength={200}
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="e.g. Call on arrival"
              />
            </div>
          </div>

          <div className="checkout-block">
            <div className="payment-head-row">
              <h3>2. Payment Method</h3>
              <span className="demo-pill">
                <ShieldIcon size={13} />
                No real payment gateway
              </span>
            </div>

            <div className="payment-method-grid" role="radiogroup">
              {PAYMENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={paymentMethod === opt.id}
                  className={`payment-option-card${paymentMethod === opt.id ? " selected" : ""}`}
                  onClick={() => {
                    setPaymentMethod(opt.id);
                    setError("");
                  }}
                >
                  <div className="payment-option-top">
                    <strong className="payment-title">{opt.name}</strong>
                    <span className="payment-badge">{opt.badge}</span>
                  </div>
                  <span className="payment-sub">{opt.sub}</span>
                </button>
              ))}
            </div>

            <div className="payment-detail-box">
              {paymentMethod === "COD" && (
                <p className="field-hint">
                  Order starts as <strong>PENDING</strong> with payment status{" "}
                  <strong>PENDING</strong>; payment completes when delivered.
                </p>
              )}

              {paymentMethod === "UPI" && (
                <div className="payment-panel">
                  <div className="upi-app-chips">
                    {UPI_APPS.map((app) => (
                      <button
                        key={app}
                        type="button"
                        className={`upi-app-chip${upiApp === app ? " active" : ""}`}
                        onClick={() => setUpiApp(app)}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div className="field">
                    <label htmlFor="upiIdInput">Simulated UPI ID</label>
                    <input
                      id="upiIdInput"
                      type="text"
                      placeholder="arjun@okicici"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {paymentMethod === "CARD" && (
                <div className="payment-panel">
                  <div className="field-label-row">
                    <span>Simulated {detectCardBrand(cardNumber)}</span>
                    <button type="button" className="link-helper" onClick={handleFillDemoCard}>
                      Fill test card
                    </button>
                  </div>
                  <div className="field">
                    <label htmlFor="cardNum">16-Digit Card Number</label>
                    <input
                      id="cardNum"
                      type="text"
                      maxLength={19}
                      placeholder="4532 8910 2245 4242"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cardHolder">Cardholder Name</label>
                    <input
                      id="cardHolder"
                      type="text"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="cardExp">Expiry (MM/YY)</label>
                      <input
                        id="cardExp"
                        type="text"
                        maxLength={5}
                        placeholder="09/29"
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="cardCvv">CVV</label>
                      <input
                        id="cardCvv"
                        type="password"
                        maxLength={4}
                        placeholder="842"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === "NETBANKING" && (
                <div className="payment-panel">
                  <div className="bank-grid">
                    {BANKS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        className={`bank-chip${bank === b ? " active" : ""}`}
                        onClick={() => setBank(b)}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {paymentMethod !== "COD" && (
                <label className="sim-fail-toggle">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                  />
                  <span>Simulate payment decline (tests stock rollback &amp; FAILED tx)</span>
                </label>
              )}
            </div>
          </div>

          {error && <p className="form-status error" role="alert">{error}</p>}

          <button
            type="submit"
            className="btn btn-primary btn-block checkout-submit-btn"
            disabled={submitting || cartItems.length === 0}
          >
            {submitting
              ? "Processing transaction in MySQL..."
              : `Place Order · ${formatINR(cartSummary.totalAmount)}`}
          </button>
        </form>

        <aside className="order-summary">
          <div className="summary-header">
            <h3>Order Summary ({cartSummary.itemCount})</h3>
            <Link to="/cart" className="link-helper">
              Edit bag
            </Link>
          </div>
          {cartItems.length === 0 ? (
            <p className="empty-msg">Your bag is empty.</p>
          ) : (
            <>
              <ul className="summary-list">
                {cartItems.map((item) => (
                  <li key={item.cart_item_id} className="summary-item">
                    <img src={item.image_url} alt={item.product_name} className="summary-item-thumb" />
                    <div className="summary-item-info">
                      <strong>{item.product_name}</strong>
                      <span>
                        Size {item.size} · {item.color} × {item.quantity}
                      </span>
                    </div>
                    <span className="summary-item-total">{formatINR(item.line_total)}</span>
                  </li>
                ))}
              </ul>
              <div className="summary-breakdown">
                <div>
                  <span>MRP Total</span>
                  <span>{formatINR(cartSummary.mrpSubtotal)}</span>
                </div>
                {cartSummary.discountAmount > 0 && (
                  <div>
                    <span>Discounts</span>
                    <span className="text-success">−{formatINR(cartSummary.discountAmount)}</span>
                  </div>
                )}
                <div>
                  <span>Shipping</span>
                  <span>
                    {cartSummary.shippingFee === 0 ? "Complimentary" : formatINR(cartSummary.shippingFee)}
                  </span>
                </div>
              </div>
              <div className="summary-total">
                <span>Grand Total</span>
                <span>{formatINR(cartSummary.totalAmount)}</span>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
