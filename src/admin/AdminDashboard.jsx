// src/admin/AdminDashboard.jsx — Full Administrative Control Suite
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera, Video, Film, CreditCard, Star, Settings, FileText,
  LogOut, Plus, Trash2, Edit3, Save, Check, AlertTriangle, Eye, ArrowUpRight
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  PHOTOS, VIDEOS, CARDS, REVIEWS, HOW_I_WORK, RULES, BUSINESS
} from '../data/sampleData'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('photos')
  const [notification, setNotification] = useState('')

  // Local state initialized with sample data (allows immediate demo usage even without Supabase connection)
  const [photosList, setPhotosList] = useState(PHOTOS)
  const [videosList, setVideosList] = useState(VIDEOS)
  const [cardsList, setCardsList] = useState(CARDS)
  const [reviewsList, setReviewsList] = useState(REVIEWS)
  const [howIWorkList, setHowIWorkList] = useState(HOW_I_WORK)
  const [rulesList, setRulesList] = useState(RULES)
  const [businessSettings, setBusinessSettings] = useState(BUSINESS)

  // Modals / Form inputs
  const [newPhoto, setNewPhoto] = useState({ category: 'Wedding', url: '', alt: '' })
  const [newVideo, setNewVideo] = useState({ category: 'Wedding Reel', title: '', thumb: '', youtubeId: '', isReel: true })
  const [newCard, setNewCard] = useState({ type: 'Animation', title: '', preview: '', price: '₹500', msg: '' })
  const [newReview, setNewReview] = useState({ name: '', event: 'Wedding', stars: 5, text: '' })

  const showNotification = (msg) => {
    setNotification(msg)
    setTimeout(() => setNotification(''), 4000)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/admin')
  }

  // 1. Photo actions
  const handleAddPhoto = (e) => {
    e.preventDefault()
    if (!newPhoto.url) return
    const item = { id: Date.now(), ...newPhoto }
    setPhotosList([item, ...photosList])
    setNewPhoto({ category: 'Wedding', url: '', alt: '' })
    showNotification('Photo published successfully!')
  }

  const handleDeletePhoto = (id) => {
    if (window.confirm('Are you sure you want to delete this photo?')) {
      setPhotosList(photosList.filter(p => p.id !== id))
      showNotification('Photo deleted.')
    }
  }

  // 2. Video actions
  const handleAddVideo = (e) => {
    e.preventDefault()
    if (!newVideo.youtubeId && !newVideo.thumb) return
    const item = { id: Date.now(), ...newVideo }
    setVideosList([item, ...videosList])
    setNewVideo({ category: 'Wedding Reel', title: '', thumb: '', youtubeId: '', isReel: true })
    showNotification('Video/Reel added successfully!')
  }

  const handleDeleteVideo = (id) => {
    if (window.confirm('Are you sure you want to remove this video?')) {
      setVideosList(videosList.filter(v => v.id !== id))
      showNotification('Video removed.')
    }
  }

  // 3. Card actions
  const handleAddCard = (e) => {
    e.preventDefault()
    if (!newCard.title || !newCard.preview) return
    const item = { id: Date.now(), ...newCard }
    setCardsList([item, ...cardsList])
    setNewCard({ type: 'Animation', title: '', preview: '', price: '₹500', msg: '' })
    showNotification('Card template added!')
  }

  const handleDeleteCard = (id) => {
    if (window.confirm('Delete this card design?')) {
      setCardsList(cardsList.filter(c => c.id !== id))
      showNotification('Card deleted.')
    }
  }

  // 4. Review actions
  const handleAddReview = (e) => {
    e.preventDefault()
    if (!newReview.name || !newReview.text) return
    const item = { id: Date.now(), ...newReview }
    setReviewsList([item, ...reviewsList])
    setNewReview({ name: '', event: 'Wedding', stars: 5, text: '' })
    showNotification('Review added!')
  }

  const handleDeleteReview = (id) => {
    if (window.confirm('Delete review?')) {
      setReviewsList(reviewsList.filter(r => r.id !== id))
      showNotification('Review removed.')
    }
  }

  return (
    <div className="min-h-screen bg-[#070707] text-white flex flex-col md:flex-row font-['Poppins']">
      {/* ────────────────── SIDEBAR NAVIGATION ────────────────── */}
      <aside className="w-full md:w-64 bg-black/80 border-r border-[#D4AF37]/20 p-6 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-8">
            <Camera className="text-[#D4AF37] w-6 h-6" />
            <div>
              <h1 className="font-['Playfair_Display'] text-xl font-bold gold-text">OM DIGITAL</h1>
              <span className="text-[10px] tracking-widest text-white/50 uppercase">Admin Management</span>
            </div>
          </div>

          <nav className="space-y-1.5 text-sm">
            {[
              { id: 'photos', label: 'Photos Management', icon: Camera },
              { id: 'videos', label: 'Videos & Reels', icon: Video },
              { id: 'cards', label: 'Cards Catalogue', icon: CreditCard },
              { id: 'settings', label: 'Contact & Settings', icon: Settings },
              { id: 'reviews', label: 'Client Reviews', icon: Star },
              { id: 'workflow', label: 'Process & Rules', icon: FileText },
            ].map(tab => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-left ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-[#D4AF37] to-[#F0D060] text-black font-semibold shadow-md shadow-[#D4AF37]/20'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={18} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="pt-8 border-t border-white/10 space-y-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between text-xs text-white/60 hover:text-[#D4AF37] p-2 rounded-lg transition-colors"
          >
            <span>Preview Live Site</span>
            <ArrowUpRight size={14} />
          </a>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-950/30 text-red-400 hover:bg-red-900/40 text-sm transition-colors"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ────────────────── MAIN CONTENT AREA ────────────────── */}
      <main className="flex-1 p-6 sm:p-10 overflow-y-auto">
        {/* Toast Notification */}
        {notification && (
          <div className="fixed top-6 right-6 z-50 bg-[#D4AF37] text-black font-semibold px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
            <Check size={18} />
            <span>{notification}</span>
          </div>
        )}

        {/* ── 1. PHOTOS TAB ── */}
        {activeTab === 'photos' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Photos Library</h2>
                <p className="text-sm text-white/50">Upload new high-resolution event photos or change categories.</p>
              </div>
            </div>

            {/* Quick Upload Form */}
            <form onSubmit={handleAddPhoto} className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-4">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <Plus size={18} className="text-[#D4AF37]" />
                <span>Upload New Photo</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="url"
                  required
                  placeholder="Image URL (or Supabase public link)"
                  value={newPhoto.url}
                  onChange={e => setNewPhoto({ ...newPhoto, url: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <select
                  value={newPhoto.category}
                  onChange={e => setNewPhoto({ ...newPhoto, category: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {['Wedding', 'Song Shoot', 'Engagement', 'Couple', 'Baby Shower'].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Caption / Alt text (e.g. Royal Wedding)"
                  value={newPhoto.alt}
                  onChange={e => setNewPhoto({ ...newPhoto, alt: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <button type="submit" className="btn-gold text-xs py-2 px-5">
                Add to Portfolio
              </button>
            </form>

            {/* Photos Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {photosList.map(photo => (
                <div key={photo.id} className="relative rounded-xl overflow-hidden group border border-white/10 bg-white/5">
                  <img src={photo.url} alt={photo.alt} className="w-full h-44 object-cover" />
                  <div className="p-3 bg-black/80 flex items-center justify-between text-xs">
                    <span className="text-[#D4AF37] font-semibold">{photo.category}</span>
                    <button
                      onClick={() => handleDeletePhoto(photo.id)}
                      className="p-1.5 rounded-lg bg-red-950/60 text-red-400 hover:bg-red-800 hover:text-white transition-colors"
                      title="Delete Photo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 2. VIDEOS TAB ── */}
        {activeTab === 'videos' && (
          <div className="space-y-8">
            <div>
              <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Videos & Reels</h2>
              <p className="text-sm text-white/50">Manage widescreen video teasers and vertical 9:16 Instagram-style reels.</p>
            </div>

            {/* Add Video Form */}
            <form onSubmit={handleAddVideo} className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-4">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <Plus size={18} className="text-[#D4AF37]" />
                <span>Add Video or Reel</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Video Title"
                  value={newVideo.title}
                  onChange={e => setNewVideo({ ...newVideo, title: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="YouTube Video ID (e.g. dQw4w9WgXcQ)"
                  value={newVideo.youtubeId}
                  onChange={e => setNewVideo({ ...newVideo, youtubeId: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  placeholder="Thumbnail URL"
                  value={newVideo.thumb}
                  onChange={e => setNewVideo({ ...newVideo, thumb: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <select
                  value={newVideo.category}
                  onChange={e => setNewVideo({
                    ...newVideo,
                    category: e.target.value,
                    isReel: e.target.value.includes('Reel')
                  })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white"
                >
                  <option value="Wedding Demo">Wedding Demo (16:9)</option>
                  <option value="Wedding Reel">Wedding Reel (9:16)</option>
                  <option value="Song Reel">Song Reel (9:16)</option>
                  <option value="Engagement Reel">Engagement Reel (9:16)</option>
                  <option value="Baby Shower Reel">Baby Shower Reel (9:16)</option>
                  <option value="Full Event Reel">Full Event Reel (9:16)</option>
                </select>
              </div>
              <button type="submit" className="btn-gold text-xs py-2 px-5">
                Save Video
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {videosList.map(vid => (
                <div key={vid.id} className="glass-card rounded-xl overflow-hidden border border-white/10 p-4 space-y-3">
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-black/60">
                    <img src={vid.thumb} alt={vid.title} className="w-full h-full object-cover" />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] bg-black/70 text-[#D4AF37]">
                      {vid.category}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold truncate pr-2">{vid.title}</p>
                    <button
                      onClick={() => handleDeleteVideo(vid.id)}
                      className="text-red-400 hover:text-red-300 p-1"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 3. CARDS TAB ── */}
        {activeTab === 'cards' && (
          <div className="space-y-8">
            <div>
              <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Cards Catalogue</h2>
              <p className="text-sm text-white/50">Add and manage Animated, Normal, and Memorial Death cards.</p>
            </div>

            <form onSubmit={handleAddCard} className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-4">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <Plus size={18} className="text-[#D4AF37]" />
                <span>Add Card Template</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Card Title"
                  value={newCard.title}
                  onChange={e => setNewCard({ ...newCard, title: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  required
                  placeholder="Preview Image URL"
                  value={newCard.preview}
                  onChange={e => setNewCard({ ...newCard, preview: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Price (e.g. ₹500/set)"
                  value={newCard.price}
                  onChange={e => setNewCard({ ...newCard, price: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <select
                  value={newCard.type}
                  onChange={e => setNewCard({ ...newCard, type: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white"
                >
                  <option value="Animation">Animation Card</option>
                  <option value="Normal">Normal Card</option>
                  <option value="Death">Death Card (Memorial)</option>
                </select>
              </div>
              <button type="submit" className="btn-gold text-xs py-2 px-5">
                Add Card Design
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {cardsList.map(card => (
                <div key={card.id} className="glass-card rounded-xl overflow-hidden border border-white/10 p-4 space-y-3">
                  <img src={card.preview} alt={card.title} className="w-full h-44 object-cover rounded-lg" />
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] text-[#D4AF37] font-semibold uppercase">{card.type} Card</span>
                      <h4 className="text-sm font-bold text-white">{card.title}</h4>
                      <p className="text-xs text-white/50">{card.price}</p>
                    </div>
                    <button onClick={() => handleDeleteCard(card.id)} className="text-red-400 p-1">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 4. SETTINGS & CONTACT TAB ── */}
        {activeTab === 'settings' && (
          <div className="space-y-8 max-w-3xl">
            <div>
              <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Business Settings</h2>
              <p className="text-sm text-white/50">Modify contact information, address, and tagline across the site.</p>
            </div>

            <div className="glass-card p-6 sm:p-8 rounded-2xl border border-[#D4AF37]/30 space-y-5">
              <div>
                <label className="block text-xs uppercase text-white/70 mb-1.5 font-semibold">Studio Tagline</label>
                <input
                  type="text"
                  value={businessSettings.tagline}
                  onChange={e => setBusinessSettings({ ...businessSettings, tagline: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase text-white/70 mb-1.5 font-semibold">Phone Number</label>
                  <input
                    type="text"
                    value={businessSettings.phone}
                    onChange={e => setBusinessSettings({ ...businessSettings, phone: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase text-white/70 mb-1.5 font-semibold">WhatsApp (Digits Only)</label>
                  <input
                    type="text"
                    value={businessSettings.whatsapp}
                    onChange={e => setBusinessSettings({ ...businessSettings, whatsapp: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase text-white/70 mb-1.5 font-semibold">Email Address</label>
                <input
                  type="email"
                  value={businessSettings.email}
                  onChange={e => setBusinessSettings({ ...businessSettings, email: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs uppercase text-white/70 mb-1.5 font-semibold">Studio Physical Address</label>
                <textarea
                  rows={2}
                  value={businessSettings.address}
                  onChange={e => setBusinessSettings({ ...businessSettings, address: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white resize-none"
                />
              </div>

              <button
                type="button"
                onClick={() => showNotification('Business settings saved!')}
                className="btn-gold text-xs py-3 px-6"
              >
                <Save size={16} />
                <span>Save Settings</span>
              </button>
            </div>
          </div>
        )}

        {/* ── 5. CLIENT REVIEWS TAB ── */}
        {activeTab === 'reviews' && (
          <div className="space-y-8">
            <div>
              <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Client Testimonials</h2>
              <p className="text-sm text-white/50">Add new client endorsements and manage existing ratings.</p>
            </div>

            <form onSubmit={handleAddReview} className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-4">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <Plus size={18} className="text-[#D4AF37]" />
                <span>Add New Testimonial</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Client Name"
                  value={newReview.name}
                  onChange={e => setNewReview({ ...newReview, name: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Event Type (e.g. Wedding)"
                  value={newReview.event}
                  onChange={e => setNewReview({ ...newReview, event: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <select
                  value={newReview.stars}
                  onChange={e => setNewReview({ ...newReview, stars: Number(e.target.value) })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white"
                >
                  <option value={5}>5 Stars (★★★★★)</option>
                  <option value={4}>4 Stars (★★★★)</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                placeholder="Review text..."
                value={newReview.text}
                onChange={e => setNewReview({ ...newReview, text: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
              />
              <button type="submit" className="btn-gold text-xs py-2 px-5">
                Publish Review
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {reviewsList.map(rev => (
                <div key={rev.id} className="glass-card p-5 rounded-xl border border-white/10 flex justify-between items-start">
                  <div>
                    <div className="flex gap-1 text-[#D4AF37] mb-2">
                      {[...Array(rev.stars)].map((_, i) => <Star key={i} size={14} className="fill-[#D4AF37]" />)}
                    </div>
                    <p className="text-sm italic text-white/80 mb-2">"{rev.text}"</p>
                    <p className="text-xs font-bold text-white">{rev.name} — <span className="text-white/50">{rev.event}</span></p>
                  </div>
                  <button onClick={() => handleDeleteReview(rev.id)} className="text-red-400 p-1">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 6. PROCESS & RULES TAB ── */}
        {activeTab === 'workflow' && (
          <div className="space-y-8 max-w-4xl">
            <div>
              <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Workflow & Regulations</h2>
              <p className="text-sm text-white/50">Edit your working steps and business policies.</p>
            </div>

            <div className="space-y-6">
              <div className="glass-card p-6 rounded-2xl border border-white/10">
                <h3 className="font-bold text-lg text-white mb-4">How I Work (5 Milestones)</h3>
                <div className="space-y-3">
                  {howIWorkList.map((step, idx) => (
                    <div key={step.step} className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white/5 rounded-xl text-sm">
                      <span className="font-bold text-[#D4AF37]">{step.step}. {step.title}</span>
                      <span className="sm:col-span-2 text-white/70">{step.desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card p-6 rounded-2xl border border-white/10">
                <h3 className="font-bold text-lg text-white mb-4">Terms & Regulations</h3>
                <div className="space-y-3">
                  {rulesList.map((r, idx) => (
                    <div key={r.title} className="p-3 bg-white/5 rounded-xl text-sm">
                      <p className="font-bold text-white">{r.title}</p>
                      <p className="text-xs text-white/60 mt-0.5">{r.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
