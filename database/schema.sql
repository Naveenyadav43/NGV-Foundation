-- ==========================================================
-- NGV Foundation — MySQL Database Schema
-- Run this file once in MySQL Workbench or mysql CLI:
--   mysql -u root -p < database/schema.sql
-- ==========================================================

CREATE DATABASE IF NOT EXISTS ngv_foundation
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ngv_foundation;

-- 1. Admin users (passwords stored as bcrypt hashes)
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Gallery photos (managed from the Admin panel)
CREATE TABLE IF NOT EXISTS gallery_photos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  image_url VARCHAR(500) NOT NULL,
  caption_te VARCHAR(255) NOT NULL,
  caption_en VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Contact / Volunteer messages submitted from the website
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  email VARCHAR(150) DEFAULT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed the initial 4 field photos (safe to re-run only when table is empty)
INSERT INTO gallery_photos (image_url, caption_te, caption_en)
SELECT * FROM (
  SELECT 'images/photo-1.jpg', 'విద్యార్థులకు ప్రోత్సాహక బహుమతి ప్రదానం', 'Student Encouragement & Award Presentation'
  UNION ALL
  SELECT 'images/photo-2.jpg', 'ప్రభుత్వ పాఠశాలలో విద్యా సహాయ కార్యక్రమం', 'Government School Education Support'
  UNION ALL
  SELECT 'images/photo-3.jpg', 'బడిబాట — ప్రతి చిన్నారికి చదువు కార్యక్రమం', 'Badibaata — School Admission Drive'
  UNION ALL
  SELECT 'images/photo-4.jpg', 'పర్యావరణ పరిరక్షణ — మొక్కలు నాటే కార్యక్రమం', 'Environment Protection — Tree Plantation Drive'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM gallery_photos LIMIT 1);
