import { pool } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { validateEmail, validatePincode } from "../utils/validators.js";

export const subscribeNewsletter = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const err = validateEmail(email);
  if (err) throw new AppError(err, 400);

  await pool.execute(
    `INSERT INTO newsletter_subscribers (email, is_active)
     VALUES (?, TRUE)
     ON DUPLICATE KEY UPDATE is_active = TRUE`,
    [email]
  );

  res.status(201).json({
    ok: true,
    message: `Subscribed ${email} to StyleHub updates.`,
  });
});

export const checkPincodeServiceability = asyncHandler(async (req, res) => {
  const pincode = String(req.params.pincode || "").trim();
  const pinErr = validatePincode(pincode);
  if (pinErr) throw new AppError(pinErr, 400);

  const [rows] = await pool.execute(
    "SELECT pincode, city, state, estimated_days, is_serviceable, cod_available FROM locations WHERE pincode = ?",
    [pincode]
  );

  if (rows[0]) {
    return res.json({
      ok: true,
      known: true,
      location: rows[0],
    });
  }

  // Fallback estimate for serviceable Indian pincodes not yet cached in locations
  const isMetro = /^[145]/.test(pincode);
  return res.json({
    ok: true,
    known: false,
    location: {
      pincode,
      city: null,
      state: null,
      estimated_days: isMetro ? 3 : 5,
      is_serviceable: true,
      cod_available: true,
    },
  });
});
