import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../../.env") });

/**
 * Shared MySQL 8.0 connection pool.
 * All queries across the backend use parameterized placeholders (`?`).
 */
export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "stylehub",
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  decimalNumbers: true,
});

/**
 * Run a callback inside an explicit MySQL transaction (BEGIN -> COMMIT / ROLLBACK).
 */
export async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // Ignore rollback errors if connection already closed
    }
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Verify MySQL 8.0+ connectivity and return server version.
 */
export async function checkDatabaseHealth() {
  const [rows] = await pool.query("SELECT VERSION() AS version");
  return rows[0]?.version || "unknown";
}
