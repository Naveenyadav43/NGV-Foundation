/**
 * server.js — NGV Foundation Backend
 * Stack: Node.js + Express + Supabase (REST API via service_role OR PostgreSQL DATABASE_URL + Storage)
 * Deploy target: Render (also runs locally serving ../frontend on port 3002)
 */
require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const { createClient } = require("@supabase/supabase-js");
const pool = require("./db");

const app = express();
const PORT = Number(process.env.PORT || 3002);
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-in-env";

// Supabase client (works over HTTPS using service_role key — no DATABASE_URL required!)
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "gallery";
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false }
      })
    : null;

const FRONTEND_DIR = path.resolve(__dirname, "..", "frontend");
const UPLOADS_DIR = path.resolve(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// CORS: allow configured Vercel domain(s) or all origins during local dev
const rawOrigin = (process.env.CORS_ORIGIN || "*").trim();
const allowedOrigins =
  rawOrigin === "*"
    ? "*"
    : rawOrigin.split(",").map((o) => o.trim()).filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins === "*" ? true : allowedOrigins,
    credentials: false
  })
);
app.use(express.json());
app.use("/uploads", express.static(UPLOADS_DIR));
if (fs.existsSync(FRONTEND_DIR)) {
  app.use(express.static(FRONTEND_DIR));
}

// Multer uses memory storage so files can be uploaded directly to Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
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

// JWT Auth middleware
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

// Ensure the env-configured admin exists in the admins table (hashed with bcrypt)
async function ensureAdminSeeded() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!username || !password) return;

  try {
    const hash = await bcrypt.hash(password, 10);
    if (supabase) {
      const { error } = await supabase
        .from("admins")
        .upsert({ username, password_hash: hash }, { onConflict: "username" });
      if (error) throw error;
      console.log(`Admin account "${username}" synced via Supabase.`);
    } else if (hasDatabaseUrl) {
      await pool.query(
        `INSERT INTO admins (username, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (username)
         DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [username, hash]
      );
      console.log(`Admin account "${username}" synced via PostgreSQL.`);
    }
  } catch (err) {
    console.error("ensureAdminSeeded error:", err.message);
  }
}

// ── PUBLIC ROUTES ──────────────────────────────────────────────────────────

app.get("/api/health", async (_req, res) => {
  try {
    if (supabase) {
      const { error } = await supabase.from("gallery_photos").select("id").limit(1);
      if (error) throw error;
      return res.json({ ok: true, database: "connected (supabase)", storage: "supabase" });
    }
    if (hasDatabaseUrl) {
      await pool.query("SELECT 1");
      return res.json({ ok: true, database: "connected (pg)", storage: "local" });
    }
    return res.status(503).json({
      ok: false,
      database: "disconnected",
      message: "Set SUPABASE_SERVICE_ROLE_KEY or DATABASE_URL on the backend."
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      database: "disconnected",
      message: err.message
    });
  }
});

app.get("/api/gallery", async (_req, res) => {
  try {
    if (supabase) {
      const { data, error } = await supabase
        .from("gallery_photos")
        .select("id, image_url, caption_te, caption_en, created_at")
        .order("id", { ascending: false });
      if (error) throw error;
      return res.json(data);
    }
    const { rows } = await pool.query(
      "SELECT id, image_url, caption_te, caption_en, created_at FROM gallery_photos ORDER BY id DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error("GET /api/gallery error:", err.message);
    res.status(503).json({ error: "Database unavailable" });
  }
});

app.post("/api/messages", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();
  const email = String(req.body.email || "").trim();
  const message = String(req.body.message || "").trim();

  if (!name || !message) {
    return res.status(400).json({ error: "Name and message are required." });
  }

  try {
    if (supabase) {
      const { data, error } = await supabase
        .from("messages")
        .insert({ name, phone: phone || null, email: email || null, message })
        .select("id")
        .single();
      if (error) throw error;
      return res.status(201).json({ id: data.id, message: "Message saved successfully." });
    }
    const { rows } = await pool.query(
      "INSERT INTO messages (name, phone, email, message) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, phone || null, email || null, message]
    );
    res.status(201).json({ id: rows[0].id, message: "Message saved successfully." });
  } catch (err) {
    console.error("POST /api/messages error:", err.message);
    res.status(503).json({ error: "Could not save message. Please try again shortly." });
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
    let admin = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("admins")
        .select("id, username, password_hash")
        .eq("username", username)
        .limit(1);
      if (error) throw error;
      admin = data && data.length ? data[0] : null;
    } else {
      const { rows } = await pool.query(
        "SELECT id, username, password_hash FROM admins WHERE username = $1 LIMIT 1",
        [username]
      );
      admin = rows.length ? rows[0] : null;
    }

    if (!admin) {
      return res.status(401).json({ error: "Invalid username or password." });
    }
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
    res.status(503).json({ error: "Database unavailable." });
  }
});

app.get("/api/admin/messages", requireAdmin, async (_req, res) => {
  try {
    if (supabase) {
      const { data, error } = await supabase
        .from("messages")
        .select("id, name, phone, email, message, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return res.json(data);
    }
    const { rows } = await pool.query(
      "SELECT id, name, phone, email, message, created_at FROM messages ORDER BY created_at DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error("GET /api/admin/messages error:", err.message);
    res.status(500).json({ error: "Failed to load messages." });
  }
});

app.delete("/api/admin/messages/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid message ID." });

  try {
    if (supabase) {
      const { error, count } = await supabase
        .from("messages")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      if (!count) return res.status(404).json({ error: "Message not found." });
      return res.json({ ok: true });
    }
    const result = await pool.query("DELETE FROM messages WHERE id = $1", [id]);
    if (!result.rowCount) return res.status(404).json({ error: "Message not found." });
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/messages error:", err.message);
    res.status(500).json({ error: "Failed to delete message." });
  }
});

app.post("/api/admin/gallery", requireAdmin, upload.single("photo"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Please select an image file." });
  }
  const captionTe = String(req.body.caption_te || "").trim();
  const captionEn = String(req.body.caption_en || "").trim();
  if (!captionTe || !captionEn) {
    return res.status(400).json({ error: "Both Telugu and English captions are required." });
  }

  const ext = path.extname(req.file.originalname).toLowerCase();
  const fileName = `gallery-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
  let imageUrl = "";

  try {
    if (supabase) {
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });
      if (uploadError) throw uploadError;

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
      imageUrl = pub.publicUrl;

      const { data, error } = await supabase
        .from("gallery_photos")
        .insert({ image_url: imageUrl, caption_te: captionTe, caption_en: captionEn })
        .select("id, image_url, caption_te, caption_en, created_at")
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    const dest = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(dest, req.file.buffer);
    imageUrl = `uploads/${fileName}`;

    const { rows } = await pool.query(
      `INSERT INTO gallery_photos (image_url, caption_te, caption_en)
       VALUES ($1, $2, $3)
       RETURNING id, image_url, caption_te, caption_en, created_at`,
      [imageUrl, captionTe, captionEn]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error("POST /api/admin/gallery error:", err.message);
    res.status(500).json({ error: "Failed to upload gallery photo." });
  }
});

app.delete("/api/admin/gallery/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid photo ID." });

  try {
    let imageUrl = "";
    if (supabase) {
      const { data: rows, error: findErr } = await supabase
        .from("gallery_photos")
        .select("image_url")
        .eq("id", id)
        .limit(1);
      if (findErr) throw findErr;
      if (!rows || !rows.length) return res.status(404).json({ error: "Photo not found." });
      imageUrl = rows[0].image_url;

      const { error: delErr } = await supabase.from("gallery_photos").delete().eq("id", id);
      if (delErr) throw delErr;
    } else {
      const { rows } = await pool.query(
        "SELECT image_url FROM gallery_photos WHERE id = $1",
        [id]
      );
      if (!rows.length) return res.status(404).json({ error: "Photo not found." });
      imageUrl = rows[0].image_url;
      await pool.query("DELETE FROM gallery_photos WHERE id = $1", [id]);
    }

    const encodedBucket = encodeURIComponent(STORAGE_BUCKET);
    if (supabase && (imageUrl.includes(`/storage/v1/object/public/${STORAGE_BUCKET}/`) || imageUrl.includes(`/storage/v1/object/public/${encodedBucket}/`))) {
      const marker = imageUrl.includes(`/storage/v1/object/public/${encodedBucket}/`)
        ? `/storage/v1/object/public/${encodedBucket}/`
        : `/storage/v1/object/public/${STORAGE_BUCKET}/`;
      const storagePath = decodeURIComponent(imageUrl.split(marker)[1] || "");
      if (storagePath) {
        await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
      }
    } else if (imageUrl.startsWith("uploads/")) {
      const filePath = path.join(UPLOADS_DIR, path.basename(imageUrl));
      if (fs.existsSync(filePath)) fs.unlink(filePath, () => {});
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/gallery error:", err.message);
    res.status(500).json({ error: "Failed to delete photo." });
  }
});

// Serve frontend fallback when running locally as a single server
if (fs.existsSync(path.join(FRONTEND_DIR, "index.html"))) {
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({ error: "API route not found" });
    }
    res.sendFile(path.join(FRONTEND_DIR, "index.html"));
  });
}

// Error handler (including multer file-type/size errors)
app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Bad request" });
});

app.listen(PORT, async () => {
  console.log(
    `NGV Foundation API running on port ${PORT} (db: ${supabase ? "supabase-https" : hasDatabaseUrl ? "pg" : "none"})`
  );
  await ensureAdminSeeded();
});
