import { AppError } from "../middleware/errorHandler.js";
import { validatePincode } from "./validators.js";

/**
 * Look up an existing location by 6-digit pincode, or insert it into `locations`
 * inside the active connection/transaction so users/orders stay 3NF-normalized.
 */
export async function resolveOrCreateLocation(conn, { pincode, city, state }) {
  const pinErr = validatePincode(pincode);
  if (pinErr) throw new AppError(pinErr, 400);

  const cleanPin = String(pincode).trim();
  const cleanCity = String(city || "").trim();
  const cleanState = String(state || "").trim();

  const [existing] = await conn.execute(
    "SELECT location_id, pincode, city, state, is_serviceable, cod_available FROM locations WHERE pincode = ?",
    [cleanPin]
  );
  if (existing[0]) {
    if (!existing[0].is_serviceable) {
      throw new AppError(`Delivery is currently unavailable for pincode ${cleanPin}.`, 400);
    }
    return existing[0];
  }

  if (cleanCity.length < 2 || cleanCity.length > 80) {
    throw new AppError("City must be between 2 and 80 characters.", 400);
  }
  if (cleanState.length < 2 || cleanState.length > 80) {
    throw new AppError("State must be between 2 and 80 characters.", 400);
  }

  const [insertRes] = await conn.execute(
    `INSERT INTO locations (pincode, city, state, estimated_days, is_serviceable, cod_available)
     VALUES (?, ?, ?, 5, TRUE, TRUE)`,
    [cleanPin, cleanCity, cleanState]
  );

  return {
    location_id: insertRes.insertId,
    pincode: cleanPin,
    city: cleanCity,
    state: cleanState,
    is_serviceable: 1,
    cod_available: 1,
  };
}
