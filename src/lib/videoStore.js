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
    return Array.isArray(parsed)
      ? parsed.filter((c) => c && typeof c === 'object' && typeof c.name === 'string')
      : DEFAULT_VIDEO_CATEGORIES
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
    return Array.isArray(parsed) ? parsed.filter((v) => v && typeof v === 'object') : VIDEOS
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
  const storageHandler = (e) => {
    if (e.key === null || e.key === CATEGORIES_KEY || e.key === VIDEOS_KEY) {
      callback()
    }
  }
  window.addEventListener(STORE_EVENT, handler)
  window.addEventListener('storage', storageHandler)
  return () => {
    window.removeEventListener(STORE_EVENT, handler)
    window.removeEventListener('storage', storageHandler)
  }
}

export function videoBelongsToCategory(video, category) {
  if (!video || !category) return false
  if (category.id && video.categoryId != null && String(video.categoryId).trim() !== '') {
    if (String(video.categoryId) === String(category.id)) return true
  }
  const vCat = String(video.category || '').trim().toLowerCase()
  const cName = String(category.name || '').trim().toLowerCase()
  const cMatch = String(category.matchKey || '').trim().toLowerCase()
  return vCat === cName || (Boolean(cMatch) && vCat === cMatch)
}

export function getCategoryCover(category, videosInCategory) {
  if (typeof category?.coverUrl === 'string' && category.coverUrl.trim()) {
    return category.coverUrl.trim()
  }
  if (!Array.isArray(videosInCategory)) return ''
  const firstWithThumb = videosInCategory.find((v) => typeof v?.thumb === 'string' && v.thumb.trim())
  return firstWithThumb ? firstWithThumb.thumb.trim() : ''
}

export function toWebPThumb(url, width = 720) {
  if (typeof url !== 'string' || !url) return ''
  if (!url.includes('images.unsplash.com')) return url
  try {
    const parsed = new URL(url)
    parsed.searchParams.set('w', String(width))
    parsed.searchParams.set('fm', 'webp')
    parsed.searchParams.set('q', '75')
    return parsed.toString()
  } catch {
    return url
  }
}

const YOUTUBE_HOSTS = new Set([
  'youtu.be',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/

// Safely extract a strictly validated 11-char YouTube video ID from a raw ID or YouTube URL.
export function extractYouTubeId(input) {
  if (!input) return ''
  const trimmed = String(input).trim()
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    const host = url.hostname.toLowerCase()
    if (!YOUTUBE_HOSTS.has(host)) return ''
    if (host === 'youtu.be') {
      const candidate = url.pathname.replace(/^\/+/, '').split('/')[0] || ''
      return YOUTUBE_ID_RE.test(candidate) ? candidate : ''
    }
    const vParam = url.searchParams.get('v') || ''
    if (YOUTUBE_ID_RE.test(vParam)) return vParam
    const parts = url.pathname.split('/').filter(Boolean)
    const segIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live')
    if (segIdx !== -1 && parts[segIdx + 1]) {
      const candidate = parts[segIdx + 1]
      return YOUTUBE_ID_RE.test(candidate) ? candidate : ''
    }
  } catch {
    return ''
  }
  return ''
}

export function getVideoCountLabel(count) {
  return count === 1 ? '1 video' : `${count} videos`
}
