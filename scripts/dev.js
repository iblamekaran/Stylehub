/**
 * Unified StyleHub development & demo launcher.
 * Starts the Express REST API (backend) and Vite React dev server (frontend)
 * from a single terminal using Node's built-in child_process module.
 */

import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backendDir = resolve(rootDir, "backend");
const frontendDir = resolve(rootDir, "frontend");
const viteBin = resolve(frontendDir, "node_modules/vite/bin/vite.js");
const watchMode = !process.argv.includes("--no-watch");

if (!existsSync(resolve(backendDir, "node_modules")) || !existsSync(viteBin)) {
  console.error('Dependencies are missing. Run "npm run install:all" from StyleHub_2 first.');
  process.exit(1);
}

const children = [];
let shuttingDown = false;

/**
 * Prefixes streamed output lines with the service label so backend and
 * frontend logs stay clearly separated in a single terminal.
 */
function pipeOutput(stream, label, target) {
  let buffer = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`[${label}] ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer) target.write(`[${label}] ${buffer}\n`);
  });
}

/** Kills a spawned child and its sub-processes (important for --watch / Vite on Windows). */
function killChildTree(child) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      return;
    } catch {
      // Fall back to direct kill if taskkill failed or process already exited
    }
  }
  child.kill();
}

/** Terminates all running child services once on exit or failure. */
function stopAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killChildTree(child);
  }
  process.exitCode = exitCode;
}

/** Spawns a Node service with labeled output and unified shutdown handling. */
function launchService(label, args, cwd) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  pipeOutput(child.stdout, label, process.stdout);
  pipeOutput(child.stderr, label, process.stderr);

  child.on("error", (err) => {
    console.error(`[${label}] Failed to start:`, err.message);
    stopAll(1);
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      const reason = signal ? `signal ${signal}` : `code ${code ?? 0}`;
      console.error(`[${label}] Exited unexpectedly (${reason}). Stopping remaining services.`);
      stopAll(code || 1);
    }
  });

  children.push(child);
  return child;
}

const backendArgs = watchMode ? ["--watch", "--watch-path=src", "src/server.js"] : ["src/server.js"];
const frontendPort = process.env.VITE_PORT || "5173";
const backendPort = process.env.PORT || "5000";

console.log(
  `Starting StyleHub (Frontend: http://localhost:${frontendPort}, Backend: http://127.0.0.1:${backendPort})...`
);

launchService("backend", backendArgs, backendDir);
launchService("frontend", [viteBin], frontendDir);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stopAll(0));
}
process.on("exit", () => stopAll(process.exitCode ?? 0));
