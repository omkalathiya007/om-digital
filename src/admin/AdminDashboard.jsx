// src/admin/AdminDashboard.jsx — Full Administrative Control Suite
import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera, Video, Settings,
  LogOut, Plus, Trash2, Save, Check, ArrowUpRight, ArrowUp, ArrowDown, AlertCircle
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { getBusinessSettings, saveBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'
import {
  getPhotoCategories,
  savePhotoCategories,
  getStoredPhotos,
  saveStoredPhotos,
  subscribePhotoStore,
  photoBelongsToCategory,
  getPhotoCategoryCover,
} from '../lib/photoStore'
import {
  getVideoCategories,
  saveVideoCategories,
  getStoredVideos,
  saveStoredVideos,
  subscribeVideoStore,
  videoBelongsToCategory,
  getCategoryCover,
  toWebPThumb,
} from '../lib/videoStore'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('photos')
  const [notification, setNotification] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const notifyTimerRef = useRef(null)
  const errorTimerRef = useRef(null)

  // Local state backed by localStorage stores (allows immediate usage and syncs live with public site)
  const [photosList, setPhotosList] = useState(getStoredPhotos)
  const [photoCategories, setPhotoCategories] = useState(getPhotoCategories)
  const [videosList, setVideosList] = useState(getStoredVideos)
  const [videoCategories, setVideoCategories] = useState(getVideoCategories)
  const [businessSettings, setBusinessSettings] = useState(getBusinessSettings)

  useEffect(() => {
    const unsubPhotos = subscribePhotoStore(() => {
      setPhotoCategories(getPhotoCategories())
      setPhotosList(getStoredPhotos())
    })
    const unsubVideos = subscribeVideoStore(() => {
      setVideoCategories(getVideoCategories())
      setVideosList(getStoredVideos())
    })
    const unsubSettings = subscribeBusinessSettings(setBusinessSettings)
    return () => {
      unsubPhotos()
      unsubVideos()
      unsubSettings()
      if (notifyTimerRef.current) window.clearTimeout(notifyTimerRef.current)
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current)
    }
  }, [])

  // Modals / Form inputs
  const [newPhoto, setNewPhoto] = useState({ category: '', url: '', alt: '' })
  const [newPhotoCategory, setNewPhotoCategory] = useState({ name: '', coverUrl: '' })
  const [newVideo, setNewVideo] = useState({
    category: '',
    title: '',
    thumb: '',
    youtubeId: '',
    videoUrl: '',
    duration: '',
    isReel: true,
  })
  const [newCategory, setNewCategory] = useState({ name: '', isReel: true, coverUrl: '' })

  const showNotification = (msg) => {
    setErrorMsg('')
    setNotification(msg)
    if (notifyTimerRef.current) window.clearTimeout(notifyTimerRef.current)
    notifyTimerRef.current = window.setTimeout(() => setNotification(''), 4000)
  }

  const showError = (msg) => {
    setNotification('')
    setErrorMsg(msg)
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current)
    errorTimerRef.current = window.setTimeout(() => setErrorMsg(''), 5000)
  }

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      navigate('/admin')
    } catch (err) {
      showError(err?.message || 'Failed to sign out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  // 1. Photo & Photo Category actions
  const updatePhotosList = (next) => {
    const res = saveStoredPhotos(next)
    if (res && !res.ok) {
      showError(res.error)
      return false
    }
    setPhotosList(next)
    return true
  }

  const updatePhotoCategories = (next) => {
    const res = savePhotoCategories(next)
    if (res && !res.ok) {
      showError(res.error)
      return false
    }
    setPhotoCategories(next)
    return true
  }

  const handleAddPhotoCategory = (e) => {
    e.preventDefault()
    const trimmed = newPhotoCategory.name.trim()
    if (!trimmed) {
      showError('Please enter a photo category name.')
      return
    }
    if (photoCategories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      showError('A photo category with that name already exists.')
      return
    }
    const item = {
      id: `pcat-${Date.now()}`,
      name: trimmed,
      coverUrl: newPhotoCategory.coverUrl.trim(),
    }
    if (updatePhotoCategories([...photoCategories, item])) {
      setNewPhotoCategory({ name: '', coverUrl: '' })
      showNotification('Photo category added to bookshelf!')
    }
  }

  const handleRenamePhotoCategory = (id, nextName) => {
    const prevCat = photoCategories.find((c) => c.id === id)
    if (!prevCat) return
    const nextCats = photoCategories.map((c) => (c.id === id ? { ...c, name: nextName } : c))
    if (updatePhotoCategories(nextCats)) {
      const prevNameLower = prevCat.name.trim().toLowerCase()
      const migratedPhotos = photosList.map((p) => {
        const matchesId = p.categoryId != null && String(p.categoryId) === String(id)
        const matchesName = String(p.category || '').trim().toLowerCase() === prevNameLower
        if (matchesId || matchesName) {
          return { ...p, category: nextName, categoryId: id }
        }
        return p
      })
      updatePhotosList(migratedPhotos)
    }
  }

  const handleUpdatePhotoCategoryCover = (id, coverUrl) => {
    updatePhotoCategories(
      photoCategories.map((c) => (c.id === id ? { ...c, coverUrl } : c))
    )
  }

  const handleMovePhotoCategory = (idx, direction) => {
    const targetIdx = idx + direction
    if (targetIdx < 0 || targetIdx >= photoCategories.length) return
    const next = [...photoCategories]
    const [moved] = next.splice(idx, 1)
    next.splice(targetIdx, 0, moved)
    if (updatePhotoCategories(next)) {
      showNotification('Photo category order updated!')
    }
  }

  const handleDeletePhotoCategory = (id) => {
    if (window.confirm('Remove this category from the Photo Collections bookshelf?')) {
      if (updatePhotoCategories(photoCategories.filter((c) => c.id !== id))) {
        showNotification('Photo category removed.')
      }
    }
  }

  const handleAddPhoto = (e) => {
    e.preventDefault()
    if (!newPhoto.url.trim()) {
      showError('Please enter a valid photo URL.')
      return
    }
    const validCat = photoCategories.find((c) => c.name === newPhoto.category) || photoCategories[0]
    if (!validCat) {
      showError('Please create a photo category first.')
      return
    }
    const item = {
      id: Date.now(),
      ...newPhoto,
      url: newPhoto.url.trim(),
      category: validCat.name,
      categoryId: validCat.id,
    }
    if (updatePhotosList([item, ...photosList])) {
      setNewPhoto({ category: validCat.name, url: '', alt: '' })
      showNotification('Photo published successfully!')
    }
  }

  const handleDeletePhoto = (id) => {
    if (window.confirm('Are you sure you want to delete this photo?')) {
      if (updatePhotosList(photosList.filter(p => p.id !== id))) {
        showNotification('Photo deleted.')
      }
    }
  }

  // 2. Video & Video Category actions
  const updateVideosList = (next) => {
    const res = saveStoredVideos(next)
    if (res && !res.ok) {
      showError(res.error)
      return false
    }
    setVideosList(next)
    return true
  }

  const updateVideoCategories = (next) => {
    const res = saveVideoCategories(next)
    if (res && !res.ok) {
      showError(res.error)
      return false
    }
    setVideoCategories(next)
    return true
  }

  const handleAddVideoCategory = (e) => {
    e.preventDefault()
    const trimmed = newCategory.name.trim()
    if (!trimmed) {
      showError('Please enter a video category name.')
      return
    }
    if (videoCategories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      showError('A video category with that name already exists.')
      return
    }
    const item = {
      id: `cat-${Date.now()}`,
      name: trimmed,
      matchKey: trimmed,
      isReel: newCategory.isReel,
      coverUrl: newCategory.coverUrl.trim(),
    }
    if (updateVideoCategories([...videoCategories, item])) {
      setNewCategory({ name: '', isReel: true, coverUrl: '' })
      showNotification('Video category added to shelf!')
    }
  }

  const handleRenameVideoCategory = (id, nextName) => {
    const prevCat = videoCategories.find((c) => c.id === id)
    if (!prevCat) return
    const nextCats = videoCategories.map((c) => (c.id === id ? { ...c, name: nextName } : c))
    if (updateVideoCategories(nextCats)) {
      const prevNameLower = prevCat.name.trim().toLowerCase()
      const migratedVideos = videosList.map((v) => {
        const matchesId = v.categoryId != null && String(v.categoryId) === String(id)
        const matchesName = String(v.category || '').trim().toLowerCase() === prevNameLower
        if (matchesId || matchesName) {
          return { ...v, category: nextName, categoryId: id }
        }
        return v
      })
      updateVideosList(migratedVideos)
    }
  }

  const handleUpdateCategoryCover = (id, coverUrl) => {
    updateVideoCategories(
      videoCategories.map((c) => (c.id === id ? { ...c, coverUrl } : c))
    )
  }

  const handleToggleCategoryFormat = (id) => {
    updateVideoCategories(
      videoCategories.map((c) => (c.id === id ? { ...c, isReel: !c.isReel } : c))
    )
  }

  const handleMoveVideoCategory = (idx, direction) => {
    const targetIdx = idx + direction
    if (targetIdx < 0 || targetIdx >= videoCategories.length) return
    const next = [...videoCategories]
    const [moved] = next.splice(idx, 1)
    next.splice(targetIdx, 0, moved)
    if (updateVideoCategories(next)) {
      showNotification('Category order updated!')
    }
  }

  const handleDeleteVideoCategory = (id) => {
    if (window.confirm('Remove this category from the Video Collections bookshelf?')) {
      if (updateVideoCategories(videoCategories.filter((c) => c.id !== id))) {
        showNotification('Video category removed.')
      }
    }
  }

  const handleAddVideo = (e) => {
    e.preventDefault()
    if (!newVideo.title.trim()) {
      showError('Please provide a video title.')
      return
    }
    if (!newVideo.youtubeId.trim() && !newVideo.videoUrl.trim() && !newVideo.thumb.trim()) {
      showError('Please provide at least a YouTube ID/URL, MP4 URL, or thumbnail URL.')
      return
    }
    const catObj = videoCategories.find((c) => c.name === newVideo.category) || videoCategories[0]
    if (!catObj) {
      showError('Please create a video category first.')
      return
    }
    const item = {
      id: Date.now(),
      category: catObj.name,
      categoryId: catObj.id,
      title: newVideo.title.trim(),
      thumb: newVideo.thumb.trim(),
      youtubeId: newVideo.youtubeId.trim(),
      videoUrl: newVideo.videoUrl.trim(),
      duration: newVideo.duration.trim(),
      isReel: catObj.isReel,
    }
    if (updateVideosList([item, ...videosList])) {
      setNewVideo({
        category: catObj.name,
        title: '',
        thumb: '',
        youtubeId: '',
        videoUrl: '',
        duration: '',
        isReel: catObj.isReel,
      })
      showNotification('Video/Reel added successfully!')
    }
  }

  const handleDeleteVideo = (id) => {
    if (window.confirm('Are you sure you want to remove this video?')) {
      if (updateVideosList(videosList.filter(v => v.id !== id))) {
        showNotification('Video removed.')
      }
    }
  }

  const handleSaveSettings = () => {
    const email = String(businessSettings.email || '').trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('Please enter a valid email address.')
      return
    }
    const waDigits = String(businessSettings.whatsapp || '').replace(/\D+/g, '')
    if (waDigits.length < 10 || waDigits.length > 15) {
      showError('Please enter a valid WhatsApp number (10 to 15 digits including country code).')
      return
    }
    const cleanSettings = {
      ...businessSettings,
      whatsapp: waDigits,
      email,
    }
    const res = saveBusinessSettings(cleanSettings)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setBusinessSettings(cleanSettings)
    showNotification('Business settings saved!')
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
              { id: 'settings', label: 'Contact & Settings', icon: Settings },
            ].map(tab => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-left cursor-pointer ${activeTab === tab.id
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
            rel="noopener noreferrer"
            className="min-h-[44px] flex items-center justify-between text-xs text-white/60 hover:text-[#D4AF37] p-2 rounded-lg transition-colors"
          >
            <span>Preview Live Site</span>
            <ArrowUpRight size={14} />
          </a>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-950/30 text-red-400 hover:bg-red-900/40 text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            <LogOut size={16} />
            <span>{loggingOut ? 'Signing Out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* ────────────────── MAIN CONTENT AREA ────────────────── */}
      <main className="flex-1 p-6 sm:p-10 overflow-y-auto">
        {/* Toast Notification */}
        {notification && (
          <div role="status" className="fixed top-6 right-6 z-[190] pointer-events-none bg-[#D4AF37] text-black font-semibold px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
            <Check size={18} />
            <span>{notification}</span>
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-sm flex items-center gap-2.5">
            <AlertCircle size={18} className="text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ── 1. PHOTOS TAB ── */}
        {activeTab === 'photos' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-['Playfair_Display'] text-3xl font-bold text-white">Photos Library</h2>
                <p className="text-sm text-white/50">Manage Photo Collections bookshelf categories, covers, order, and photos.</p>
              </div>
            </div>

            {/* Photo Collections Bookshelf Categories */}
            <div className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-5">
              <div>
                <h3 className="font-bold text-lg text-white">Photo Collections Bookshelf Categories</h3>
                <p className="text-xs text-white/50">
                  Changes here immediately sync with the Gallery Photo Department 3D bookshelf.
                </p>
              </div>

              <form onSubmit={handleAddPhotoCategory} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="New Category Name"
                  value={newPhotoCategory.name}
                  onChange={e => setNewPhotoCategory({ ...newPhotoCategory, name: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  placeholder="Cover Photo URL (optional)"
                  value={newPhotoCategory.coverUrl}
                  onChange={e => setNewPhotoCategory({ ...newPhotoCategory, coverUrl: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <button type="submit" className="btn-gold text-xs py-2.5 px-4 justify-center">
                  <Plus size={15} />
                  <span>Add Category</span>
                </button>
              </form>

              <div className="space-y-3">
                {photoCategories.map((cat, idx) => {
                  const catPhotos = photosList.filter((p) => photoBelongsToCategory(p, cat))
                  const activeCover = getPhotoCategoryCover(cat, catPhotos)
                  return (
                    <div
                      key={cat.id}
                      className="flex flex-col lg:flex-row lg:items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10"
                    >
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-bold text-[#D4AF37] tabular-nums w-6">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#161616] border border-[#D4AF37]/30 shrink-0">
                          {activeCover ? (
                            <img
                              src={toWebPThumb(activeCover, 200)}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                      </div>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => handleRenamePhotoCategory(cat.id, e.target.value)}
                          aria-label={`Photo category ${idx + 1} name`}
                          className="px-3 py-2 rounded-lg bg-[#141414] border border-white/10 text-sm text-white"
                        />
                        <input
                          type="url"
                          placeholder="Cover photo URL (blank = first photo)"
                          value={cat.coverUrl || ''}
                          onChange={(e) => handleUpdatePhotoCategoryCover(cat.id, e.target.value)}
                          aria-label={`Photo category ${idx + 1} cover URL`}
                          className="px-3 py-2 rounded-lg bg-[#141414] border border-white/10 text-sm text-white"
                        />
                        {catPhotos.length > 0 && (
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-white/50">Quick-pick cover:</span>
                            {catPhotos.slice(0, 6).map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleUpdatePhotoCategoryCover(cat.id, p.url)}
                                title={p.alt}
                                className={`w-8 h-8 rounded overflow-hidden border transition-all cursor-pointer ${cat.coverUrl === p.url
                                  ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                                  : 'border-white/20 hover:border-[#D4AF37]/60'
                                  }`}
                              >
                                <img src={toWebPThumb(p.url, 120)} alt="" className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMovePhotoCategory(idx, -1)}
                          disabled={idx === 0}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-[#141414] border border-white/10 text-white/70 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${cat.name} up`}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMovePhotoCategory(idx, 1)}
                          disabled={idx === photoCategories.length - 1}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-[#141414] border border-white/10 text-white/70 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${cat.name} down`}
                        >
                          <ArrowDown size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePhotoCategory(cat.id)}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-red-950/40 text-red-400 hover:bg-red-900/60 cursor-pointer"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )
                })}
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
                  value={photoCategories.some((c) => c.name === newPhoto.category) ? newPhoto.category : (photoCategories[0]?.name || '')}
                  onChange={e => setNewPhoto({ ...newPhoto, category: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {photoCategories.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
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
                      type="button"
                      onClick={() => handleDeletePhoto(photo.id)}
                      aria-label={`Delete photo ${photo.alt || photo.id}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center p-1.5 rounded-lg bg-red-950/60 text-red-400 hover:bg-red-800 hover:text-white transition-colors cursor-pointer"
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
              <p className="text-sm text-white/50">Manage Video Collections bookshelf categories, covers, order, and videos.</p>
            </div>

            {/* Category Bookshelf Management (Order, Rename, Format, Cover Thumbnail) */}
            <div className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-5">
              <div>
                <h3 className="font-bold text-lg text-white">Video Collections Bookshelf Categories</h3>
                <p className="text-xs text-white/50">
                  Changes here immediately sync with the Gallery Video Department 3D bookshelf.
                </p>
              </div>

              {/* Add Category Form */}
              <form onSubmit={handleAddVideoCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="New Category Name"
                  value={newCategory.name}
                  onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  placeholder="Cover Thumbnail URL (optional)"
                  value={newCategory.coverUrl}
                  onChange={e => setNewCategory({ ...newCategory, coverUrl: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <select
                  value={newCategory.isReel ? 'reel' : 'wide'}
                  onChange={e => setNewCategory({ ...newCategory, isReel: e.target.value === 'reel' })}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white"
                >
                  <option value="reel">9:16 Reel</option>
                  <option value="wide">16:9 Demo Video</option>
                </select>
                <button type="submit" className="btn-gold text-xs py-2.5 px-4 justify-center">
                  <Plus size={15} />
                  <span>Add Category</span>
                </button>
              </form>

              {/* Ordered Categories List */}
              <div className="space-y-3">
                {videoCategories.map((cat, idx) => {
                  const catVideos = videosList.filter((v) => videoBelongsToCategory(v, cat))
                  const activeCover = getCategoryCover(cat, catVideos)
                  return (
                    <div
                      key={cat.id}
                      className="flex flex-col lg:flex-row lg:items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10"
                    >
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-bold text-[#D4AF37] tabular-nums w-6">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#161616] border border-[#D4AF37]/30 shrink-0">
                          {activeCover ? (
                            <img
                              src={toWebPThumb(activeCover, 200)}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                      </div>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => handleRenameVideoCategory(cat.id, e.target.value)}
                          aria-label={`Category ${idx + 1} name`}
                          className="px-3 py-2 rounded-lg bg-[#141414] border border-white/10 text-sm text-white"
                        />
                        <input
                          type="url"
                          placeholder="Cover thumbnail URL (blank = first video)"
                          value={cat.coverUrl || ''}
                          onChange={(e) => handleUpdateCategoryCover(cat.id, e.target.value)}
                          aria-label={`Category ${idx + 1} cover URL`}
                          className="px-3 py-2 rounded-lg bg-[#141414] border border-white/10 text-sm text-white"
                        />
                        {catVideos.filter((v) => v.thumb).length > 0 && (
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-white/50">Quick-pick cover:</span>
                            {catVideos.filter((v) => v.thumb).slice(0, 6).map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => handleUpdateCategoryCover(cat.id, v.thumb)}
                                title={v.title}
                                className={`w-8 h-8 rounded overflow-hidden border transition-all cursor-pointer ${cat.coverUrl === v.thumb
                                  ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                                  : 'border-white/20 hover:border-[#D4AF37]/60'
                                  }`}
                              >
                                <img src={toWebPThumb(v.thumb, 120)} alt="" className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCategoryFormat(cat.id)}
                          className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[#141414] border border-white/15 text-[11px] text-[#F5E6BE] hover:border-[#D4AF37] cursor-pointer"
                          title="Toggle 9:16 Reel / 16:9 Demo"
                        >
                          {cat.isReel ? '9:16 Reel' : '16:9 Demo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveVideoCategory(idx, -1)}
                          disabled={idx === 0}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-[#141414] border border-white/10 text-white/70 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${cat.name} up`}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveVideoCategory(idx, 1)}
                          disabled={idx === videoCategories.length - 1}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-[#141414] border border-white/10 text-white/70 hover:text-[#D4AF37] disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${cat.name} down`}
                        >
                          <ArrowDown size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVideoCategory(cat.id)}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center p-2 rounded-lg bg-red-950/40 text-red-400 hover:bg-red-900/60 cursor-pointer"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Add Video Form */}
            <form onSubmit={handleAddVideo} className="glass-card p-6 rounded-2xl border border-[#D4AF37]/30 space-y-4">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <Plus size={18} className="text-[#D4AF37]" />
                <span>Add Video or Reel</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  placeholder="YouTube Video ID or URL"
                  value={newVideo.youtubeId}
                  onChange={e => setNewVideo({ ...newVideo, youtubeId: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  placeholder="MP4 Preview URL (optional)"
                  value={newVideo.videoUrl}
                  onChange={e => setNewVideo({ ...newVideo, videoUrl: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  placeholder="Thumbnail URL"
                  value={newVideo.thumb}
                  onChange={e => setNewVideo({ ...newVideo, thumb: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Duration (e.g. 03:45)"
                  value={newVideo.duration}
                  onChange={e => setNewVideo({ ...newVideo, duration: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
                <select
                  value={videoCategories.some((c) => c.name === newVideo.category) ? newVideo.category : (videoCategories[0]?.name || '')}
                  onChange={e => {
                    const cat = videoCategories.find((c) => c.name === e.target.value)
                    setNewVideo({
                      ...newVideo,
                      category: e.target.value,
                      isReel: cat ? cat.isReel : true,
                    })
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] border border-white/10 text-sm text-white"
                >
                  {videoCategories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.isReel ? '9:16' : '16:9'})
                    </option>
                  ))}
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
                    {vid.thumb ? (
                      <img src={vid.thumb} alt={vid.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/40">
                        <Video size={24} />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] bg-black/70 text-[#D4AF37]">
                      {vid.category}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold truncate pr-2">{vid.title}</p>
                    <button
                      type="button"
                      onClick={() => handleDeleteVideo(vid.id)}
                      aria-label={`Delete video ${vid.title || vid.id}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center text-red-400 hover:text-red-300 p-1 rounded-lg cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 3. SETTINGS & CONTACT TAB ── */}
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
                onClick={handleSaveSettings}
                className="btn-gold text-xs py-3 px-6"
              >
                <Save size={16} />
                <span>Save Settings</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
