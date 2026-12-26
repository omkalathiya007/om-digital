// src/lib/settingsStore.js — Shared business settings store backed by localStorage (with sampleData defaults)
import { BUSINESS } from '../data/sampleData'

const SETTINGS_KEY = 'om_digital_settings_v1'
const STORE_EVENT = 'om-digital-settings-updated'

export function getBusinessSettings() {
  const envWa = import.meta.env.VITE_WHATSAPP_NUMBER
  const base = {
    ...BUSINESS,
    whatsapp: envWa || BUSINESS.whatsapp,
  }
  if (typeof window === 'undefined') return base
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base
    return { ...base, ...parsed }
  } catch {
    return base
  }
}

export function saveBusinessSettings(settings) {
  if (typeof window === 'undefined') return { ok: false, error: 'Storage unavailable' }
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    window.dispatchEvent(new CustomEvent(STORE_EVENT))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to save settings (storage quota exceeded?)' }
  }
}

export function subscribeBusinessSettings(callback) {
  if (typeof window === 'undefined') return () => {}
  const handler = () => callback(getBusinessSettings())
  const storageHandler = (e) => {
    if (e.key === null || e.key === SETTINGS_KEY) {
      callback(getBusinessSettings())
    }
  }
  window.addEventListener(STORE_EVENT, handler)
  window.addEventListener('storage', storageHandler)
  return () => {
    window.removeEventListener(STORE_EVENT, handler)
    window.removeEventListener('storage', storageHandler)
  }
}
