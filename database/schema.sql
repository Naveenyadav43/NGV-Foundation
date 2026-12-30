-- ==========================================================
-- NGV Foundation — Supabase PostgreSQL Schema
-- Run this inside: Supabase Dashboard → SQL Editor → New query
-- ==========================================================

-- 1. Admin users (passwords stored as bcrypt hashes)
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Gallery photos (managed from the Admin panel)
CREATE TABLE IF NOT EXISTS gallery_photos (
  id SERIAL PRIMARY KEY,
  image_url VARCHAR(500) NOT NULL,
  caption_te VARCHAR(255) NOT NULL,
  caption_en VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Contact / Volunteer messages submitted from the website
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(150),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed the initial 4 field photos (only when gallery_photos is empty)
INSERT INTO gallery_photos (image_url, caption_te, caption_en)
SELECT * FROM (VALUES
  ('images/photo-1.jpg', 'విద్యార్థులకు ప్రోత్సాహక బహుమతి ప్రదానం', 'Student Encouragement & Award Presentation'),
  ('images/photo-2.jpg', 'ప్రభుత్వ పాఠశాలలో విద్యా సహాయ కార్యక్రమం', 'Government School Education Support'),
  ('images/photo-3.jpg', 'బడిబాట — ప్రతి చిన్నారికి చదువు కార్యక్రమం', 'Badibaata — School Admission Drive'),
  ('images/photo-4.jpg', 'పర్యావరణ పరిరక్షణ — మొక్కలు నాటే కార్యక్రమం', 'Environment Protection — Tree Plantation Drive')
) AS seed(image_url, caption_te, caption_en)
WHERE NOT EXISTS (SELECT 1 FROM gallery_photos LIMIT 1);

-- ==========================================================
-- Row Level Security (RLS) Policies
-- Protects data when accessed via Supabase Publishable/Anon Key
-- ==========================================================

-- Lock down admins table completely (backend/service role only)
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

-- Gallery: anyone can VIEW photos; only backend/admin can insert/delete
ALTER TABLE gallery_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view gallery photos" ON gallery_photos;
CREATE POLICY "Public can view gallery photos"
  ON gallery_photos
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Messages: anyone can SUBMIT a message; only backend/admin can read/delete
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit contact messages" ON messages;
CREATE POLICY "Public can submit contact messages"
  ON messages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Explicit table permissions for Supabase anon/authenticated roles
REVOKE ALL ON TABLE public.admins FROM anon, authenticated;
GRANT SELECT ON TABLE public.gallery_photos TO anon, authenticated;
GRANT INSERT ON TABLE public.messages TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.messages_id_seq TO anon, authenticated;
