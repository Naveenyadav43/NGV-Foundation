/**
 * seed-admin.js — Creates or updates the Admin account in MySQL
 * Usage:
 *   cd backend
 *   npm run seed-admin
 */
require("dotenv").config();
const bcrypt = require("bcryptjs");
const pool = require("./db");

async function main() {
  const username = (process.env.ADMIN_USERNAME || "admin").trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    console.error("ERROR: Set ADMIN_PASSWORD in backend/.env before running seed-admin.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO admins (username, password_hash)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
    [username, hash]
  );

  console.log(`Admin account "${username}" is ready in MySQL.`);
  await pool.end();
}

main().catch((err) => {
  console.error("Failed to seed admin:", err.message);
  process.exit(1);
});
