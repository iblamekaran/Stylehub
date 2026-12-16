export function validateUsername(username = "") {
  const clean = String(username).trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{3,29}$/.test(clean)) {
    return "Username must be 4–30 characters, start with a letter, and contain only letters, numbers, or underscores.";
  }
  return "";
}

export function validateEmail(email = "") {
  const clean = String(email).trim();
  if (!clean || clean.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return "Please enter a valid email address.";
  }
  return "";
}

export function validatePassword(password = "") {
  const pw = String(password);
  if (
    pw.length < 8 ||
    pw.length > 24 ||
    !/[A-Z]/.test(pw) ||
    !/[a-z]/.test(pw) ||
    !/[0-9]/.test(pw) ||
    !/[^A-Za-z0-9\s]/.test(pw) ||
    /\s/.test(pw)
  ) {
    return "Password must be 8–24 chars with uppercase, lowercase, digit, special character, and no spaces.";
  }
  return "";
}

export function validatePhone(phone = "") {
  const clean = String(phone).trim();
  if (!/^[0-9]{10}$/.test(clean) || /^(\d)\1+$/.test(clean)) {
    return "Phone number must be a valid 10-digit number.";
  }
  return "";
}

export function validatePincode(pincode = "") {
  const clean = String(pincode).trim();
  if (!/^[0-9]{6}$/.test(clean) || /^(\d)\1+$/.test(clean)) {
    return "Pincode must be a valid 6-digit Indian postal code.";
  }
  return "";
}

export function validateUpiId(upiId = "") {
  const clean = String(upiId).trim();
  if (!/^[A-Za-z0-9._-]{2,40}@[A-Za-z0-9]{2,20}$/.test(clean)) {
    return "Enter a valid UPI ID (e.g. arjun@okicici).";
  }
  return "";
}

export function validateCardDetails({ cardNumber = "", cardName = "", expiry = "", cvv = "" } = {}) {
  const digits = String(cardNumber).replace(/\D/g, "");
  if (digits.length !== 16 || /^(\d)\1+$/.test(digits)) {
    return "Enter a valid 16-digit card number.";
  }
  if (String(cardName).trim().length < 2) {
    return "Enter a valid cardholder name.";
  }
  const expMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(expiry).trim());
  if (!expMatch) {
    return "Enter expiry in MM/YY format.";
  }
  const expMonth = Number.parseInt(expMatch[1], 10);
  const expYear = 2000 + Number.parseInt(expMatch[2], 10);
  const now = new Date();
  if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
    return "This card is expired.";
  }
  const cvvDigits = String(cvv).replace(/\D/g, "");
  if (cvvDigits.length < 3 || cvvDigits.length > 4) {
    return "CVV must be 3 or 4 digits.";
  }
  return "";
}

export function slugify(text = "") {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
