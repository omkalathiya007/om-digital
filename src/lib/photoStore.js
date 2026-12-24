// src/lib/photoStore.js
// Shared photo categories & photos store backed by localStorage (with sampleData defaults).
// Enables AdminDashboard changes (add/rename/remove/reorder/cover selection) to reflect
// automatically on the Gallery Photo Department 3D bookshelf and album grid.
import { PHOTOS } from '../data/sampleData'

const CATEGORIES_KEY = 'om_digital_photo_categories_v1'
const PHOTOS_KEY = 'om_digital_photos_v1'
const STORE_EVENT = 'om-digital-photo-store-updated'

export const DEFAULT_PHOTO_CATEGORIES = [
  { id: 'pcat-wedding', name: 'Wedding', coverUrl: '' },
  { id: 'pcat-song-shoot', name: 'Song Shoot', coverUrl: '' },
  { id: 'pcat-engagement', name: 'Engagement', coverUrl: '' },
  { id: 'pcat-couple', name: 'Couple', coverUrl: '' },
  { id: 'pcat-baby-shower', name: 'Baby Shower', coverUrl: '' },
]

export function getPhotoCategories() {
  if (typeof window === 'undefined') return DEFAULT_PHOTO_CATEGORIES
  try {
    const raw = window.localStorage.getItem(CATEGORIES_KEY)
    if (!raw) return DEFAULT_PHOTO_CATEGORIES
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PHOTO_CATEGORIES
  } catch {
    return DEFAULT_PHOTO_CATEGORIES
  }
}

export function savePhotoCategories(categories) {
  if (typeof window === 'undefined') return { ok: false, error: 'Storage unavailable' }
  try {
    window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories))
    window.dispatchEvent(new CustomEvent(STORE_EVENT))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save photo categories (storage full?)' }
  }
}

export function getStoredPhotos() {
  if (typeof window === 'undefined') return PHOTOS
  try {
    const raw = window.localStorage.getItem(PHOTOS_KEY)
    if (!raw) return PHOTOS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : PHOTOS
  } catch {
    return PHOTOS
  }
}

export function saveStoredPhotos(photos) {
  if (typeof window === 'undefined') return { ok: false, error: 'Storage unavailable' }
  try {
    window.localStorage.setItem(PHOTOS_KEY, JSON.stringify(photos))
    window.dispatchEvent(new CustomEvent(STORE_EVENT))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save photos (storage full?)' }
  }
}

export function subscribePhotoStore(callback) {
  if (typeof window === 'undefined') return () => {}
  const handler = () => callback()
  window.addEventListener(STORE_EVENT, handler)
  window.addEventListener('storage', handler)
  return () => {
    window.removeEventListener(STORE_EVENT, handler)
    window.removeEventListener('storage', handler)
  }
}

export function photoBelongsToCategory(photo, category) {
  if (!photo || !category) return false
  return (photo.category || '').trim().toLowerCase() === (category.name || '').trim().toLowerCase()
}

export function getPhotoCategoryCover(category, photosInCategory) {
  if (category?.coverUrl && category.coverUrl.trim()) {
    return category.coverUrl.trim()
  }
  const firstWithUrl = photosInCategory.find((p) => p.url && p.url.trim())
  return firstWithUrl ? firstWithUrl.url.trim() : ''
}

export function getPhotoCountLabel(count) {
  return count === 1 ? '1 photo' : `${count} photos`
}
