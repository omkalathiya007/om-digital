// src/lib/videoStore.js
// Shared video categories & videos store backed by localStorage (with sampleData defaults).
// Enables AdminDashboard changes (add/rename/remove/reorder/cover selection) to reflect
// automatically on the Gallery Video Department bookshelf and grid.
import { VIDEOS } from '../data/sampleData'

const CATEGORIES_KEY = 'om_digital_video_categories_v1'
const VIDEOS_KEY = 'om_digital_videos_v1'
const STORE_EVENT = 'om-digital-video-store-updated'

export const DEFAULT_VIDEO_CATEGORIES = [
  { id: 'cat-wedding-demo', name: 'Wedding Demo Videos', matchKey: 'Wedding Demo', isReel: false, coverUrl: '' },
  { id: 'cat-wedding-reel', name: 'Wedding Reel', matchKey: 'Wedding Reel', isReel: true, coverUrl: '' },
  { id: 'cat-song-reel', name: 'Song Reel', matchKey: 'Song Reel', isReel: true, coverUrl: '' },
  { id: 'cat-engagement-reel', name: 'Engagement Reel', matchKey: 'Engagement Reel', isReel: true, coverUrl: '' },
  { id: 'cat-baby-shower-reel', name: 'Baby Shower Reel', matchKey: 'Baby Shower Reel', isReel: true, coverUrl: '' },
  { id: 'cat-full-event-reel', name: 'Full Event Reel', matchKey: 'Full Event Reel', isReel: true, coverUrl: '' },
]

export function getVideoCategories() {
  if (typeof window === 'undefined') return DEFAULT_VIDEO_CATEGORIES
  try {
    const raw = window.localStorage.getItem(CATEGORIES_KEY)
    if (!raw) return DEFAULT_VIDEO_CATEGORIES
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_VIDEO_CATEGORIES
  } catch {
    return DEFAULT_VIDEO_CATEGORIES
  }
}

export function saveVideoCategories(categories) {
  if (typeof window === 'undefined') return { ok: false, error: 'Storage unavailable' }
  try {
    window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories))
    window.dispatchEvent(new CustomEvent(STORE_EVENT))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save video categories (storage full?)' }
  }
}

export function getStoredVideos() {
  if (typeof window === 'undefined') return VIDEOS
  try {
    const raw = window.localStorage.getItem(VIDEOS_KEY)
    if (!raw) return VIDEOS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : VIDEOS
  } catch {
    return VIDEOS
  }
}

export function saveStoredVideos(videos) {
  if (typeof window === 'undefined') return { ok: false, error: 'Storage unavailable' }
  try {
    window.localStorage.setItem(VIDEOS_KEY, JSON.stringify(videos))
    window.dispatchEvent(new CustomEvent(STORE_EVENT))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save videos (storage full?)' }
  }
}

export function subscribeVideoStore(callback) {
  if (typeof window === 'undefined') return () => { }
  const handler = () => callback()
  window.addEventListener(STORE_EVENT, handler)
  window.addEventListener('storage', handler)
  return () => {
    window.removeEventListener(STORE_EVENT, handler)
    window.removeEventListener('storage', handler)
  }
}

export function videoBelongsToCategory(video, category) {
  if (!video || !category) return false
  const vCat = (video.category || '').trim().toLowerCase()
  const cName = (category.name || '').trim().toLowerCase()
  const cMatch = (category.matchKey || '').trim().toLowerCase()
  return vCat === cName || (cMatch && vCat === cMatch)
}

export function getCategoryCover(category, videosInCategory) {
  if (category?.coverUrl && category.coverUrl.trim()) {
    return category.coverUrl.trim()
  }
  const firstWithThumb = videosInCategory.find((v) => v.thumb && v.thumb.trim())
  return firstWithThumb ? firstWithThumb.thumb.trim() : ''
}

export function toWebPThumb(url, width = 720) {
  if (!url) return ''
  if (url.includes('images.unsplash.com')) {
    const clean = url.replace(/([?&])(w|fm|q)=[^&]*/g, '').replace(/[?&]$/, '')
    const sep = clean.includes('?') ? '&' : '?'
    return `${clean}${sep}w=${width}&fm=webp&q=75`
  }
  return url
}

// Safely extract a YouTube video ID from either a raw ID or a full youtube/youtu.be URL.
export function extractYouTubeId(input) {
  if (!input) return ''
  const trimmed = String(input).trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.replace('/', '').slice(0, 11)
    }
    const v = url.searchParams.get('v')
    if (v) return v.slice(0, 11)
    const parts = url.pathname.split('/').filter(Boolean)
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts')
    if (embedIdx !== -1 && parts[embedIdx + 1]) {
      return parts[embedIdx + 1].slice(0, 11)
    }
  } catch {
    return ''
  }
  return ''
}

export function getVideoCountLabel(count) {
  return count === 1 ? '1 video' : `${count} videos`
}
