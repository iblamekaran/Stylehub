import bcrypt from "bcrypt";
import { pool, withTransaction } from "../config/db.js";
import { signAuthToken } from "../middleware/auth.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { resolveOrCreateLocation } from "../utils/locationHelper.js";
import {
  validateEmail,
  validatePassword,
  validatePhone,
  validateUsername,
} from "../utils/validators.js";

function formatUserResponse(row) {
  return {
    userId: row.user_id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || "",
    role: row.role,
    addressLine: row.address_line || "",
    pincode: row.pincode || "",
    city: row.city || "",
    state: row.state || "",
    createdAt: row.created_at,
  };
}

export const register = asyncHandler(async (req, res) => {
  const username = String(req.body.username || "").trim();
  const fullName = String(req.body.fullName || username).trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const phone = req.body.phone ? String(req.body.phone).trim() : null;
  const addressLine = req.body.addressLine ? String(req.body.addressLine).trim() : null;
  const pincode = req.body.pincode ? String(req.body.pincode).trim() : "";
  const city = req.body.city ? String(req.body.city).trim() : "";
  const state = req.body.state ? String(req.body.state).trim() : "";

  const usernameErr = validateUsername(username);
  if (usernameErr) throw new AppError(usernameErr, 400);
  if (fullName.length < 2 || fullName.length > 80) {
    throw new AppError("Full name must be between 2 and 80 characters.", 400);
  }
  const emailErr = validateEmail(email);
  if (emailErr) throw new AppError(emailErr, 400);
  const passwordErr = validatePassword(password);
  if (passwordErr) throw new AppError(passwordErr, 400);
  if (phone) {
    const phoneErr = validatePhone(phone);
    if (phoneErr) throw new AppError(phoneErr, 400);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const createdUser = await withTransaction(async (conn) => {
    const [dups] = await conn.execute(
      "SELECT user_id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)",
      [username, email]
    );
    if (dups.length > 0) {
      throw new AppError("Username or email is already registered.", 409);
    }

    let locationId = null;
    if (pincode) {
      const loc = await resolveOrCreateLocation(conn, { pincode, city, state });
      locationId = loc.location_id;
    }

    const [insertRes] = await conn.execute(
      `INSERT INTO users (username, full_name, email, password_hash, phone, role, address_line, location_id)
       VALUES (?, ?, ?, ?, ?, 'customer', ?, ?)`,
      [username, fullName, email, passwordHash, phone, addressLine, locationId]
    );

    const userId = insertRes.insertId;
    await conn.execute("INSERT INTO wishlists (user_id) VALUES (?)", [userId]);

    const [rows] = await conn.execute(
      `SELECT u.*, l.pincode, l.city, l.state
       FROM users u
       LEFT JOIN locations l ON l.location_id = u.location_id
       WHERE u.user_id = ?`,
      [userId]
    );
    return rows[0];
  });

  const token = signAuthToken(createdUser);
  res.status(201).json({
    ok: true,
    token,
    user: formatUserResponse(createdUser),
  });
});

export const login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || req.body.username || req.body.email || "").trim();
  const password = String(req.body.password || "");

  if (!identifier || !password) {
    throw new AppError("Username/email and password are required.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT u.*, l.pincode, l.city, l.state
     FROM users u
     LEFT JOIN locations l ON l.location_id = u.location_id
     WHERE LOWER(u.username) = LOWER(?) OR LOWER(u.email) = LOWER(?)
     LIMIT 1`,
    [identifier, identifier]
  );

  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError("Invalid username/email or password.", 401);
  }
  if (!user.is_active) {
    throw new AppError("This account has been deactivated by an administrator.", 403);
  }

  const token = signAuthToken(user);
  res.json({
    ok: true,
    token,
    user: formatUserResponse(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    ok: true,
    user: req.user,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || req.user.fullName).trim();
  const phone = req.body.phone ? String(req.body.phone).trim() : null;
  const addressLine = req.body.addressLine !== undefined ? String(req.body.addressLine).trim() : req.user.addressLine;
  const pincode = req.body.pincode !== undefined ? String(req.body.pincode).trim() : req.user.pincode;
  const city = req.body.city !== undefined ? String(req.body.city).trim() : req.user.city;
  const state = req.body.state !== undefined ? String(req.body.state).trim() : req.user.state;

  if (fullName.length < 2 || fullName.length > 80) {
    throw new AppError("Full name must be between 2 and 80 characters.", 400);
  }
  if (phone) {
    const phoneErr = validatePhone(phone);
    if (phoneErr) throw new AppError(phoneErr, 400);
  }
  if (addressLine && addressLine.length < 6) {
    throw new AppError("Address line must be at least 6 characters.", 400);
  }

  const updated = await withTransaction(async (conn) => {
    let locationId = req.user.locationId;
    if (pincode) {
      const loc = await resolveOrCreateLocation(conn, { pincode, city, state });
      locationId = loc.location_id;
    } else if (req.body.pincode === "") {
      locationId = null;
    }

    await conn.execute(
      `UPDATE users
       SET full_name = ?, phone = ?, address_line = ?, location_id = ?
       WHERE user_id = ?`,
      [fullName, phone, addressLine || null, locationId, req.user.userId]
    );

    const [rows] = await conn.execute(
      `SELECT u.*, l.pincode, l.city, l.state
       FROM users u
       LEFT JOIN locations l ON l.location_id = u.location_id
       WHERE u.user_id = ?`,
      [req.user.userId]
    );
    return rows[0];
  });

  res.json({
    ok: true,
    user: formatUserResponse(updated),
  });
});
