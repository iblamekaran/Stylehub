import crypto from "node:crypto";
import { withTransaction } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { validateCardDetails, validateUpiId } from "../utils/validators.js";
import { fetchOrderWithDetails } from "./orderController.js";

const VALID_BANKS = new Set([
  "HDFC Bank",
  "ICICI Bank",
  "State Bank of India",
  "Axis Bank",
  "Kotak Mahindra",
]);

/**
 * Simulated payment processor for UPI / CARD / NETBANKING orders.
 * - Rejects invalid payment inputs or simulated failure, cancelling the
 *   pending order via cancel_order() so stock is never trapped.
 * - On success, marks transaction SUCCESS and transitions order to CONFIRMED.
 */
export const simulatePayment = asyncHandler(async (req, res) => {
  const orderId = Number.parseInt(req.body.orderId, 10);
  const paymentMethod = String(req.body.paymentMethod || "").trim().toUpperCase();
  const paymentDetails = req.body.paymentDetails || {};
  const simulateFailure = req.body.simulateFailure === true;

  if (!Number.isInteger(orderId)) throw new AppError("Valid orderId is required.", 400);
  if (!["UPI", "CARD", "NETBANKING"].includes(paymentMethod)) {
    throw new AppError("Payment simulation supports UPI, CARD, or NETBANKING.", 400);
  }

  let validationError = "";
  let meta = "";

  if (simulateFailure) {
    validationError = "Simulated payment gateway decline by user test request.";
  } else if (paymentMethod === "UPI") {
    validationError = validateUpiId(paymentDetails.upiId);
    const app = String(paymentDetails.upiApp || "UPI").trim();
    meta = `${app} · ${String(paymentDetails.upiId || "").trim()}`;
  } else if (paymentMethod === "CARD") {
    validationError = validateCardDetails(paymentDetails);
    const digits = String(paymentDetails.cardNumber || "").replace(/\D/g, "");
    const brand = digits.startsWith("4")
      ? "Visa"
      : /^(5[1-5]|2[2-7])/.test(digits)
      ? "Mastercard"
      : "RuPay";
    meta = `${brand} ending ${digits.slice(-4)}`;
  } else if (paymentMethod === "NETBANKING") {
    const bank = String(paymentDetails.bank || "").trim();
    if (!VALID_BANKS.has(bank)) {
      validationError = "Select a valid supported bank.";
    }
    meta = bank;
  }

  const outcome = await withTransaction(async (conn) => {
    const [orderRows] = await conn.execute(
      `SELECT o.order_id, o.user_id, o.order_status, t.payment_status
       FROM orders o
       JOIN transactions t ON t.order_id = o.order_id
       WHERE o.order_id = ?
       FOR UPDATE`,
      [orderId]
    );
    const ord = orderRows[0];
    if (!ord) throw new AppError("Order not found.", 404);
    if (ord.user_id !== req.user.userId && req.user.role !== "admin") {
      throw new AppError("You do not have permission to pay for this order.", 403);
    }
    if (ord.order_status !== "PENDING" || ord.payment_status !== "PENDING") {
      throw new AppError("This order is not awaiting online payment.", 400);
    }

    if (validationError) {
      // Cancel pending order via single stock-restore procedure, then record FAILED tx
      await conn.query("CALL cancel_order(?, ?, ?)", [orderId, ord.user_id, 1]);
      await conn.execute(
        `UPDATE transactions
         SET payment_status = 'FAILED', payment_meta = ?
         WHERE order_id = ?`,
        [validationError.slice(0, 120), orderId]
      );
      return { failed: true, error: validationError };
    }

    const simRef = `SIM-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    await conn.execute(
      `UPDATE transactions
       SET payment_method = ?, payment_status = 'SUCCESS', payment_meta = ?, payment_reference = ?
       WHERE order_id = ?`,
      [paymentMethod, meta, simRef, orderId]
    );
    await conn.execute(
      `UPDATE orders SET order_status = 'CONFIRMED' WHERE order_id = ?`,
      [orderId]
    );

    const updatedOrder = await fetchOrderWithDetails(conn, orderId);
    return { failed: false, order: updatedOrder };
  });

  if (outcome.failed) {
    return res.status(400).json({
      ok: false,
      error: `${outcome.error} Pending order was rolled back and stock restored.`,
    });
  }

  return res.json({
    ok: true,
    message: "Simulated payment authorized and order confirmed.",
    order: outcome.order,
  });
});
