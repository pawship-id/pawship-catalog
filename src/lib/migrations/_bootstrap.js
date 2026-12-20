/**
 * Shared setup for the migration scripts: loads .env, resolves "@/..." and
 * enables TypeScript, then exports mongoose + dbConnect.
 * (Same setup as backfillVariantPosition.js.)
 */
const path = require("path");
const fs = require("fs");

// --- 1. Load .env before anything reads process.env -----------------------
try {
  const envPath = path.join(__dirname, "../../../.env");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf8");
    envContent.split("\n").forEach((line) => {
      if (line.trim().startsWith("#") || !line.trim()) return;
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        let value = match[2].trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
      }
    });
  } else {
    console.log("⚠️  .env file not found at:", envPath);
  }
} catch (error) {
  console.log("⚠️  Error loading .env file:", error.message);
}

// --- 2. Resolve the "@/..." alias, then enable TypeScript ------------------
const Module = require("module");
const SRC = path.join(__dirname, "../..");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) {
    return originalResolve.call(this, path.join(SRC, request.slice(2)), ...rest);
  }
  return originalResolve.call(this, request, ...rest);
};

require("ts-node").register({
  transpileOnly: true,
  compilerOptions: {
    module: "commonjs",
    target: "ES2019",
    moduleResolution: "node",
    esModuleInterop: true,
  },
});

const mongoose = require("mongoose");
const dbConnect = require("@/lib/mongodb").default;


module.exports = { mongoose, dbConnect };
