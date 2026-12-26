-- ==============================================================================
-- OM DIGITAL — Supabase Database Architecture & Security Schema
-- Run this in your Supabase project: SQL Editor -> New Query -> Paste & Run
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create Categories Table
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type TEXT NOT NULL, -- 'photo', 'video', 'card'
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Photos Table
CREATE TABLE IF NOT EXISTS photos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  url TEXT NOT NULL,
  alt TEXT NOT NULL,
  category TEXT NOT NULL,
  is_featured BOOLEAN DEFAULT false,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Create Videos Table
CREATE TABLE IF NOT EXISTS videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  thumb TEXT NOT NULL,
  youtube_id TEXT,
  video_url TEXT,
  category TEXT NOT NULL,
  is_reel BOOLEAN DEFAULT false,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Create Cards Table
CREATE TABLE IF NOT EXISTS cards (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type TEXT NOT NULL, -- 'Animation', 'Normal', 'Death'
  title TEXT NOT NULL,
  preview TEXT NOT NULL,
  price TEXT NOT NULL,
  sample_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Create Reviews Table
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  event TEXT NOT NULL,
  stars INT NOT NULL CHECK (stars >= 1 AND stars <= 5),
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Create Business Settings Table
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY DEFAULT 'general',
  name TEXT NOT NULL DEFAULT 'OM DIGITAL',
  tagline TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  instagram TEXT,
  facebook TEXT,
  youtube TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- ADMIN ROLE HELPER (used by RLS policies and frontend supabase.rpc('is_admin'))
-- After creating your admin user in Supabase Auth, run:
--   INSERT INTO public.admin_users (user_id) VALUES ('<YOUR_AUTH_USER_UUID>');
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Anyone can READ public data, but ONLY verified admins can INSERT/UPDATE/DELETE
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- 1. Categories Policies
CREATE POLICY "Public can view categories" ON categories FOR SELECT USING (true);
CREATE POLICY "Admin can modify categories" ON categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 2. Photos Policies
CREATE POLICY "Public can view photos" ON photos FOR SELECT USING (true);
CREATE POLICY "Admin can modify photos" ON photos FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. Videos Policies
CREATE POLICY "Public can view videos" ON videos FOR SELECT USING (true);
CREATE POLICY "Admin can modify videos" ON videos FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. Cards Policies
CREATE POLICY "Public can view cards" ON cards FOR SELECT USING (true);
CREATE POLICY "Admin can modify cards" ON cards FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. Reviews Policies
CREATE POLICY "Public can view reviews" ON reviews FOR SELECT USING (true);
CREATE POLICY "Admin can modify reviews" ON reviews FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. Settings Policies
CREATE POLICY "Public can view settings" ON settings FOR SELECT USING (true);
CREATE POLICY "Admin can modify settings" ON settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ==============================================================================
-- STORAGE BUCKETS SETUP
-- Create buckets for photos, videos, and cards uploads
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('photos', 'photos', true),
  ('videos', 'videos', true),
  ('cards', 'cards', true)
ON CONFLICT (id) DO NOTHING;

-- Public can read any file from these buckets
CREATE POLICY "Public read storage photos" ON storage.objects FOR SELECT USING (bucket_id = 'photos');
CREATE POLICY "Public read storage videos" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
CREATE POLICY "Public read storage cards" ON storage.objects FOR SELECT USING (bucket_id = 'cards');

-- Verified admins can upload, edit, or delete files
CREATE POLICY "Admin manage storage photos" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'photos' AND public.is_admin()) WITH CHECK (bucket_id = 'photos' AND public.is_admin());
CREATE POLICY "Admin manage storage videos" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'videos' AND public.is_admin()) WITH CHECK (bucket_id = 'videos' AND public.is_admin());
CREATE POLICY "Admin manage storage cards" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'cards' AND public.is_admin()) WITH CHECK (bucket_id = 'cards' AND public.is_admin());

-- ==============================================================================
-- SEED SAMPLE DATA
-- ==============================================================================
INSERT INTO settings (id, name, tagline, phone, whatsapp, email, address, instagram, facebook, youtube)
VALUES (
  'general',
  'OM DIGITAL',
  'Capturing Your Moments, Forever in Frame',
  '+91 98765 43210',
  '919876543210',
  'omdigital@email.com',
  '123, Main Street, Your City, State — 400001',
  'https://instagram.com/omdigital',
  'https://facebook.com/omdigital',
  'https://youtube.com/@omdigital'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO photos (url, alt, category, is_featured) VALUES
  ('https://images.unsplash.com/photo-1519741497674-611481863552?w=800', 'Royal Wedding Moment', 'Wedding', true),
  ('https://images.unsplash.com/photo-1606800052052-a08af7148866?w=800', 'Traditional Ceremony', 'Wedding', true),
  ('https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=800', 'Outdoor Sunset Song Shoot', 'Song Shoot', true),
  ('https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=800', 'Romantic Engagement Ring Ceremony', 'Engagement', true),
  ('https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=800', 'Couple Golden Hour Portrait', 'Couple', true)
ON CONFLICT DO NOTHING;
