/**
 * Helper to create operational HTTP errors with explicit status codes.
 */
export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Wrap async Express handlers so rejected promises forward cleanly to errorHandler.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

const DB_CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "PROTOCOL_CONNECTION_LOST",
  "ER_ACCESS_DENIED_ERROR",
  "ETIMEDOUT",
]);

export function errorHandler(err, _req, res, _next) {
  if (DB_CONNECTION_CODES.has(err.code)) {
    console.error("Database connection error:", err.code, err.message);
    return res.status(503).json({
      ok: false,
      error: "Database service is currently unavailable. Please verify MySQL 8.0 is running.",
    });
  }

  // User-defined MySQL SIGNAL SQLSTATE '45000' from stored procedures / triggers
  if (err.sqlState === "45000") {
    const status = /not authorized/i.test(err.message)
      ? 403
      : /not found/i.test(err.message)
      ? 404
      : 400;
    return res.status(status).json({
      ok: false,
      error: err.message,
    });
  }

  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      ok: false,
      error: "A record with that unique value already exists.",
    });
  }

  if (err.code === "ER_ROW_IS_REFERENCED_2" || err.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(409).json({
      ok: false,
      error: "Operation conflicts with linked records in the database.",
    });
  }

  if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
    return res.status(400).json({
      ok: false,
      error: "Input violated a database check constraint.",
    });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error("Unhandled API error:", err);
  }

  return res.status(status).json({
    ok: false,
    error: status >= 500 && !err.status ? "Internal server error." : err.message,
  });
}
