/**
 * seed-admin.js — Creates or updates the Admin account in Supabase PostgreSQL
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

  if (!process.env.DATABASE_URL) {
    console.error("ERROR: Set DATABASE_URL in backend/.env before running seed-admin.");
    process.exit(1);
  }
  if (!password) {
    console.error("ERROR: Set ADMIN_PASSWORD in backend/.env before running seed-admin.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO admins (username, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (username)
     DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [username, hash]
  );

  console.log(`Admin account "${username}" is ready in PostgreSQL.`);
  await pool.end();
}

main().catch((err) => {
  console.error("Failed to seed admin:", err.message);
  process.exit(1);
});
