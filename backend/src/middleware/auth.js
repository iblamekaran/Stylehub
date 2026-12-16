import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const JWT_SECRET = process.env.JWT_SECRET || "stylehub_dev_fallback_secret";

export function signAuthToken(user) {
  return jwt.sign(
    {
      userId: user.user_id,
      username: user.username,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

/**
 * Extract Bearer JWT from Authorization header.
 */
function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return "";
  return header.slice("Bearer ".length).trim();
}

/**
 * Require a valid JWT and active user row from MySQL.
 */
export async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        ok: false,
        error: "Authentication required. Please log in.",
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({
        ok: false,
        error: "Your session token is invalid or expired. Please log in again.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT u.user_id, u.username, u.full_name, u.email, u.phone, u.role,
              u.address_line, u.location_id, u.is_active, u.created_at,
              l.pincode, l.city, l.state
       FROM users u
       LEFT JOIN locations l ON l.location_id = u.location_id
       WHERE u.user_id = ?`,
      [payload.userId]
    );

    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({
        ok: false,
        error: "Account is inactive or no longer exists.",
      });
    }

    req.user = {
      userId: user.user_id,
      username: user.username,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone || "",
      role: user.role,
      addressLine: user.address_line || "",
      locationId: user.location_id,
      pincode: user.pincode || "",
      city: user.city || "",
      state: user.state || "",
      createdAt: user.created_at,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Optional auth: attaches req.user if a valid Bearer token is present, otherwise continues cleanly.
 */
export async function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const [rows] = await pool.execute(
      "SELECT user_id, username, role, is_active FROM users WHERE user_id = ?",
      [payload.userId]
    );
    if (rows[0] && rows[0].is_active) {
      req.user = {
        userId: rows[0].user_id,
        username: rows[0].username,
        role: rows[0].role,
      };
    }
  } catch {
    // Ignore expired/invalid optional token on public routes
  }
  return next();
}

/**
 * Backend role guard for all Admin endpoints.
 */
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ ok: false, error: "Authentication required." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({
      ok: false,
      error: "Admin privileges required to perform this action.",
    });
  }
  return next();
}
