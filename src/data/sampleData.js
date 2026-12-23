// src/data/sampleData.js
// ─────────────────────────────────────────────────────────────
// Placeholder / demo data shown while Supabase is not yet set up.
// Once you add real data in Supabase, the hooks will fetch from there
// and this file is no longer used.
// ─────────────────────────────────────────────────────────────

// ── Business Info ────────────────────────────────────────────
export const BUSINESS = {
  name: 'OM DIGITAL',
  tagline: 'Capturing Your Moments, Forever in Frame',
  phone: '+91 98765 43210',
  whatsapp: '919876543210',
  email: 'omdigital@email.com',
  address: '123, Main Street, Your City, State — 400001',
  instagram: 'https://instagram.com/omdigital',
  facebook: 'https://facebook.com/omdigital',
  youtube: 'https://youtube.com/@omdigital',
}

// ── Services ─────────────────────────────────────────────────
export const SERVICES = [
  { id: 1, icon: '💍', title: 'Wedding', desc: 'Full wedding coverage — ceremony to reception, every cherished moment.' },
  { id: 2, icon: '🎵', title: 'Song Shoot', desc: 'Cinematic music video production with stunning locations.' },
  { id: 3, icon: '💏', title: 'Engagement', desc: 'Romantic engagement shoots that tell your love story.' },
  { id: 4, icon: '👶', title: 'Baby Shower', desc: 'Joyful baby shower memories captured with warmth and love.' },
]

// ── Gallery Photos (use Unsplash placeholders) ───────────────
export const PHOTOS = [
  { id: 1, category: 'Wedding', url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800', alt: 'Wedding couple' },
  { id: 2, category: 'Wedding', url: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=800', alt: 'Wedding ceremony' },
  { id: 3, category: 'Song Shoot', url: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=800', alt: 'Song shoot outdoor' },
  { id: 4, category: 'Engagement', url: 'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=800', alt: 'Engagement couple' },
  { id: 5, category: 'Couple', url: 'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=800', alt: 'Couple portrait' },
  { id: 6, category: 'Baby Shower', url: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=800', alt: 'Baby shower' },
  { id: 7, category: 'Wedding', url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=800', alt: 'Wedding dance' },
  { id: 8, category: 'Song Shoot', url: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800', alt: 'Music performance' },
  { id: 9, category: 'Couple', url: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=800', alt: 'Couple sunset' },
  { id: 10, category: 'Engagement', url: 'https://images.unsplash.com/photo-1556103255-4443dbae8e5a?w=800', alt: 'Engagement ring' },
  { id: 11, category: 'Baby Shower', url: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=800', alt: 'Baby cake' },
  { id: 12, category: 'Wedding', url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=800', alt: 'Wedding flowers' },
]

// ── Videos ───────────────────────────────────────────────────
export const VIDEOS = [
  { id: 1, category: 'Wedding Demo', title: 'Wedding Highlight Reel 2024', thumb: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: false },
  { id: 2, category: 'Wedding Reel', title: 'Wedding Reel — Priya & Rahul', thumb: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: true },
  { id: 3, category: 'Song Reel', title: 'Song Reel — Tere Bina', thumb: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: true },
  { id: 4, category: 'Engagement Reel', title: 'Engagement Reel — Anjali & Karan', thumb: 'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: true },
  { id: 5, category: 'Baby Shower Reel', title: 'Baby Shower Reel', thumb: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: true },
  { id: 6, category: 'Full Event Reel', title: 'Full Wedding Event — 2024', thumb: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600', youtubeId: 'dQw4w9WgXcQ', isReel: true },
]
