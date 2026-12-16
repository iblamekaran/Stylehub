export const USERNAME_LIMITS = { min: 4, max: 30 };
export const PASSWORD_LIMITS = { min: 8, max: 24 };

export function evaluateUsername(value = "") {
  const trimmed = value.trim();
  let error = "";
  if (!trimmed) error = "Username is required.";
  else if (!/^[A-Za-z][A-Za-z0-9_]{3,29}$/.test(trimmed)) {
    error = "4–30 chars, start with a letter, only letters/numbers/underscores.";
  }
  return { isValid: !error, error };
}

export function evaluateEmail(value = "") {
  const trimmed = value.trim();
  const isValid =
    trimmed.length > 0 &&
    trimmed.length <= 100 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  return {
    isValid,
    error: !trimmed ? "Email address is required." : isValid ? "" : "Enter a valid email address.",
  };
}

export function evaluatePassword(value = "") {
  let error = "";
  if (!value) error = "Password is required.";
  else if (/\s/.test(value)) error = "Password cannot contain spaces.";
  else if (value.length < 8 || value.length > 24) error = "Password must be 8–24 characters.";
  else if (!/[A-Z]/.test(value)) error = "Include at least one uppercase letter.";
  else if (!/[a-z]/.test(value)) error = "Include at least one lowercase letter.";
  else if (!/[0-9]/.test(value)) error = "Include at least one digit.";
  else if (!/[^A-Za-z0-9\s]/.test(value)) error = "Include at least one special character.";
  return { isValid: !error, error };
}

export function validatePhone(phone = "") {
  const clean = phone.trim();
  if (!/^[0-9]{10}$/.test(clean) || /^(\d)\1+$/.test(clean)) {
    return "Enter a valid 10-digit mobile number.";
  }
  return "";
}

export function validatePincode(pincode = "") {
  const clean = pincode.trim();
  if (!/^[0-9]{6}$/.test(clean) || /^(\d)\1+$/.test(clean)) {
    return "Pincode must be a valid 6-digit code.";
  }
  return "";
}

export function validateUpiId(upiId = "") {
  const clean = upiId.trim();
  if (!/^[A-Za-z0-9._-]{2,40}@[A-Za-z0-9]{2,20}$/.test(clean)) {
    return "Enter a valid UPI ID (e.g. arjun@okicici).";
  }
  return "";
}

export function formatCardNumber(raw = "") {
  return raw.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatExpiry(raw = "") {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  return digits.length >= 3 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function detectCardBrand(number = "") {
  const digits = number.replace(/\D/g, "");
  if (digits.startsWith("4")) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^(60|65|81|82|508)/.test(digits)) return "RuPay";
  return "Card";
}

export function validateCardDetails({ cardNumber, cardName, expiry, cvv }) {
  const digits = (cardNumber || "").replace(/\D/g, "");
  if (digits.length !== 16 || /^(\d)\1+$/.test(digits)) {
    return "Enter a valid 16-digit card number.";
  }
  if ((cardName || "").trim().length < 2) return "Enter the cardholder name.";
  const expMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec((expiry || "").trim());
  if (!expMatch) return "Enter expiry in MM/YY format.";
  const expMonth = Number.parseInt(expMatch[1], 10);
  const expYear = 2000 + Number.parseInt(expMatch[2], 10);
  const now = new Date();
  if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
    return "This card has expired.";
  }
  const cvvDigits = (cvv || "").replace(/\D/g, "");
  if (cvvDigits.length < 3 || cvvDigits.length > 4) return "Enter a 3 or 4 digit CVV.";
  return "";
}
