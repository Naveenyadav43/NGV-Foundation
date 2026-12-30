/**
 * server.js — NGV Foundation Node.js + Express + MySQL Backend
 * Serves:
 *   - Static frontend from ../frontend
 *   - Uploaded gallery images from ./uploads
 *   - REST APIs:
 *       GET    /api/health
 *       GET    /api/gallery
 *       POST   /api/messages
 *       POST   /api/admin/login
 *       GET    /api/admin/messages     (protected)
 *       DELETE /api/admin/messages/:id (protected)
 *       POST   /api/admin/gallery      (protected, multipart image upload)
 *       DELETE /api/admin/gallery/:id  (protected)
 */
require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const pool = require("./db");

const app = express();
const PORT = Number(process.env.PORT || 3002);
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-in-env";

const FRONTEND_DIR = path.resolve(__dirname, "..", "frontend");
const UPLOADS_DIR = path.resolve(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(FRONTEND_DIR));

// Multer configuration for gallery photo uploads (max 5 MB, images only)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `gallery-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [".jpg", ".jpeg", ".png", ".webp"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error("Only JPG, JPEG, PNG, and WEBP images are allowed."));
    }
    cb(null, true);
  }
});

// Auth middleware for admin endpoints
function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: missing token" });
  }
  const token = authHeader.slice(7);
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Unauthorized: invalid or expired token" });
  }
}

// ── PUBLIC ROUTES ──────────────────────────────────────────────────────────

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "connected" });
  } catch (err) {
    res.status(503).json({ ok: false, database: "disconnected", message: err.message });
  }
});

// Get all gallery photos (newest or seeded order)
app.get("/api/gallery", async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, image_url, caption_te, caption_en, created_at FROM gallery_photos ORDER BY id DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error("GET /api/gallery error:", err.message);
    res.status(503).json({ error: "Database unavailable" });
  }
});

// Submit a contact / volunteer message
app.post("/api/messages", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();
  const email = String(req.body.email || "").trim();
  const message = String(req.body.message || "").trim();

  if (!name || !message) {
    return res.status(400).json({ error: "Name and message are required." });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO messages (name, phone, email, message) VALUES (?, ?, ?, ?)",
      [name, phone || null, email || null, message]
    );
    res.status(201).json({ id: result.insertId, message: "Message saved successfully." });
  } catch (err) {
    console.error("POST /api/messages error:", err.message);
    res.status(503).json({ error: "Could not save message. Please ensure MySQL is running." });
  }
});

// ── ADMIN AUTH & PROTECTED ROUTES ──────────────────────────────────────────

app.post("/api/admin/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  try {
    const [rows] = await pool.query(
      "SELECT id, username, password_hash FROM admins WHERE username = ? LIMIT 1",
      [username]
    );
    if (!rows.length) {
      return res.status(401).json({ error: "Invalid username or password." });
    }
    const admin = rows[0];
    const ok = await bcrypt.compare(password, admin.password_hash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid username or password." });
    }
    const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
      expiresIn: "8h"
    });
    res.json({ token, username: admin.username });
  } catch (err) {
    console.error("POST /api/admin/login error:", err.message);
    res.status(503).json({ error: "Database unavailable. Please ensure MySQL is running." });
  }
});

// List contact/volunteer messages
app.get("/api/admin/messages", requireAdmin, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, phone, email, message, created_at FROM messages ORDER BY created_at DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error("GET /api/admin/messages error:", err.message);
    res.status(500).json({ error: "Failed to load messages." });
  }
});

// Delete a message
app.delete("/api/admin/messages/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid message ID." });

  try {
    const [result] = await pool.query("DELETE FROM messages WHERE id = ?", [id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Message not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/messages error:", err.message);
    res.status(500).json({ error: "Failed to delete message." });
  }
});

// Upload a new gallery photo
app.post("/api/admin/gallery", requireAdmin, upload.single("photo"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Please select an image file." });
  }
  const captionTe = String(req.body.caption_te || "").trim();
  const captionEn = String(req.body.caption_en || "").trim();
  if (!captionTe || !captionEn) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: "Both Telugu and English captions are required." });
  }

  const imageUrl = `uploads/${req.file.filename}`;
  try {
    const [result] = await pool.query(
      "INSERT INTO gallery_photos (image_url, caption_te, caption_en) VALUES (?, ?, ?)",
      [imageUrl, captionTe, captionEn]
    );
    res.status(201).json({
      id: result.insertId,
      image_url: imageUrl,
      caption_te: captionTe,
      caption_en: captionEn
    });
  } catch (err) {
    fs.unlink(req.file.path, () => {});
    console.error("POST /api/admin/gallery error:", err.message);
    res.status(500).json({ error: "Failed to save gallery photo." });
  }
});

// Delete a gallery photo (and remove uploaded file if inside /uploads)
app.delete("/api/admin/gallery/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid photo ID." });

  try {
    const [rows] = await pool.query("SELECT image_url FROM gallery_photos WHERE id = ?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Photo not found." });

    const imageUrl = rows[0].image_url;
    await pool.query("DELETE FROM gallery_photos WHERE id = ?", [id]);

    if (imageUrl.startsWith("uploads/")) {
      const filePath = path.join(UPLOADS_DIR, path.basename(imageUrl));
      if (fs.existsSync(filePath)) fs.unlink(filePath, () => {});
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/gallery error:", err.message);
    res.status(500).json({ error: "Failed to delete photo." });
  }
});

// Fallback for SPA/static routes
app.get("*", (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "index.html"));
});

// Error handler (including multer file-type/size errors)
app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Bad request" });
});

app.listen(PORT, () => {
  console.log(`NGV Foundation full-stack server running at http://localhost:${PORT}`);
});
