// src/data/sampleData.js
// ─────────────────────────────────────────────────────────────
// Placeholder / demo data shown while Supabase is not yet set up.
// Once you add real data in Supabase, the hooks will fetch from there
// and this file is no longer used.
// ─────────────────────────────────────────────────────────────

// ── Business Info ────────────────────────────────────────────
export const BUSINESS = {
  name:      'OM DIGITAL',
  tagline:   'Capturing Your Moments, Forever in Frame',
  phone:     '+91 98765 43210',
  whatsapp:  '919876543210',
  email:     'omdigital@email.com',
  address:   '123, Main Street, Your City, State — 400001',
  instagram: 'https://instagram.com/omdigital',
  facebook:  'https://facebook.com/omdigital',
  youtube:   'https://youtube.com/@omdigital',
}

// ── Services ─────────────────────────────────────────────────
export const SERVICES = [
  { id: 1, icon: '💍', title: 'Wedding',     desc: 'Full wedding coverage — ceremony to reception, every cherished moment.' },
  { id: 2, icon: '🎵', title: 'Song Shoot',  desc: 'Cinematic music video production with stunning locations.' },
  { id: 3, icon: '💏', title: 'Engagement',  desc: 'Romantic engagement shoots that tell your love story.' },
  { id: 4, icon: '👶', title: 'Baby Shower', desc: 'Joyful baby shower memories captured with warmth and love.' },
  { id: 5, icon: '🎴', title: 'Invitation Cards', desc: 'Custom animated & printed invitation cards for every occasion.' },
]

// ── Gallery Photos (use Unsplash placeholders) ───────────────
export const PHOTOS = [
  { id:1,  category:'Wedding',     url:'https://images.unsplash.com/photo-1519741497674-611481863552?w=800', alt:'Wedding couple' },
  { id:2,  category:'Wedding',     url:'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=800', alt:'Wedding ceremony' },
  { id:3,  category:'Song Shoot',  url:'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=800', alt:'Song shoot outdoor' },
  { id:4,  category:'Engagement',  url:'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=800', alt:'Engagement couple' },
  { id:5,  category:'Couple',      url:'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=800', alt:'Couple portrait' },
  { id:6,  category:'Baby Shower', url:'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=800', alt:'Baby shower' },
  { id:7,  category:'Wedding',     url:'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=800', alt:'Wedding dance' },
  { id:8,  category:'Song Shoot',  url:'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800', alt:'Music performance' },
  { id:9,  category:'Couple',      url:'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=800', alt:'Couple sunset' },
  { id:10, category:'Engagement',  url:'https://images.unsplash.com/photo-1556103255-4443dbae8e5a?w=800', alt:'Engagement ring' },
  { id:11, category:'Baby Shower', url:'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=800', alt:'Baby cake' },
  { id:12, category:'Wedding',     url:'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=800', alt:'Wedding flowers' },
]

// ── Videos ───────────────────────────────────────────────────
export const VIDEOS = [
  { id:1, category:'Wedding Demo',       title:'Wedding Highlight Reel 2024', thumb:'https://images.unsplash.com/photo-1519741497674-611481863552?w=600', youtubeId:'dQw4w9WgXcQ', isReel:false },
  { id:2, category:'Wedding Reel',       title:'Wedding Reel — Priya & Rahul', thumb:'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=600', youtubeId:'dQw4w9WgXcQ', isReel:true },
  { id:3, category:'Song Reel',          title:'Song Reel — Tere Bina', thumb:'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600', youtubeId:'dQw4w9WgXcQ', isReel:true },
  { id:4, category:'Engagement Reel',    title:'Engagement Reel — Anjali & Karan', thumb:'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=600', youtubeId:'dQw4w9WgXcQ', isReel:true },
  { id:5, category:'Baby Shower Reel',   title:'Baby Shower Reel', thumb:'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=600', youtubeId:'dQw4w9WgXcQ', isReel:true },
  { id:6, category:'Full Event Reel',    title:'Full Wedding Event — 2024', thumb:'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600', youtubeId:'dQw4w9WgXcQ', isReel:true },
]

// ── Cards ─────────────────────────────────────────────────────
export const CARDS = [
  // Animation Cards
  { id:1, type:'Animation', title:'Floral Wedding Invitation', preview:'https://images.unsplash.com/photo-1513201099705-a9746072f579?w=600', price:'₹500/set', msg:'Hi! I want to order the Floral Wedding Animation Card.' },
  { id:2, type:'Animation', title:'Royal Gold Invite',         preview:'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600', price:'₹600/set', msg:'Hi! I want to order the Royal Gold Animation Card.' },
  // Normal Cards
  { id:3, type:'Normal', title:'Classic Wedding Card',          preview:'https://images.unsplash.com/photo-1522199755839-a2bacb67c546?w=600', price:'₹200/set (print)', msg:'Hi! I want to order the Classic Wedding Normal Card.' },
  { id:4, type:'Normal', title:'Engagement Invite',             preview:'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=600', price:'₹200/set (print)', msg:'Hi! I want to order the Engagement Normal Card.' },
  // Death Cards
  { id:5, type:'Death', title:'Remembrance Card (Floral)',      preview:'https://images.unsplash.com/photo-1508193638397-1c4234db14d8?w=600', price:'₹150/card', msg:'Hi, I need a Remembrance Card for a loved one.' },
  { id:6, type:'Death', title:'Peaceful Farewell Card',         preview:'https://images.unsplash.com/photo-1534841090574-cba2d662b62e?w=600', price:'₹150/card', msg:'Hi, I need a Peaceful Farewell Card.' },
]

// ── Reviews ───────────────────────────────────────────────────
export const REVIEWS = [
  { id:1, name:'Priya Sharma',   event:'Wedding',     stars:5, text:'Absolutely stunning photography! Every moment was captured so beautifully. Highly recommend OM Digital!' },
  { id:2, name:'Rahul Mehta',    event:'Song Shoot',  stars:5, text:'Professional, creative, and delivered ahead of schedule. The song video looked cinematic!' },
  { id:3, name:'Anjali Patel',   event:'Engagement',  stars:5, text:'Our engagement photos are breathtaking. We get compliments from everyone who sees them.' },
  { id:4, name:'Suresh Kumar',   event:'Baby Shower', stars:5, text:'Captured all the joy and love of our baby shower perfectly. Memories we will cherish forever.' },
  { id:5, name:'Meena Nair',     event:'Wedding',     stars:5, text:'From booking to delivery, everything was smooth. The wedding album is absolutely gorgeous!' },
]

// ── How I Work ────────────────────────────────────────────────
export const HOW_I_WORK = [
  { step:1, title:'Enquiry',   desc:'WhatsApp or call us. We discuss your event, style, and requirements.' },
  { step:2, title:'Booking',   desc:'Confirm the date with a 50% advance. We block your date exclusively.' },
  { step:3, title:'Shoot Day', desc:'Our team arrives on time, fully equipped for your special day.' },
  { step:4, title:'Editing',   desc:'Professional editing with cinematic color grading and retouching.' },
  { step:5, title:'Delivery',  desc:'Final photos/videos delivered via Google Drive link within agreed time.' },
]

// ── Rules & Regulations ──────────────────────────────────────
export const RULES = [
  { title:'Advance Payment',  desc:'50% advance required to confirm booking. Remaining balance due before delivery.' },
  { title:'Delivery Time',    desc:'Photos: 15–20 days. Videos: 25–30 days. Rush delivery available at extra charge.' },
  { title:'Cancellation',     desc:'Advance is non-refundable if cancelled within 7 days of the event.' },
  { title:'Copyright',        desc:'All photos/videos remain property of OM Digital. Used for portfolio only with client consent.' },
  { title:'Rescheduling',     desc:'Date change allowed up to 15 days before event, subject to availability.' },
]
