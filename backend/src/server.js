import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import app from "./app.js";
import { checkDatabaseHealth, pool } from "./config/db.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../.env") });

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  try {
    const version = await checkDatabaseHealth();
    console.log(`Connected to MySQL ${version} (${process.env.DB_NAME || "stylehub"})`);
  } catch (err) {
    console.error("Warning: Initial MySQL health check failed:", err.code || err.message);
  }

  const server = app.listen(PORT, () => {
    console.log(`StyleHub API running at http://127.0.0.1:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      try {
        await pool.end();
      } catch {
        // Ignore pool close errors
      }
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer();
