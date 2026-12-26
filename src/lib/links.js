// src/lib/links.js — Safe link builders for WhatsApp, tel:, and mailto:

const FALLBACK_WHATSAPP = '919876543210'

export function sanitizeWhatsAppNumber(raw) {
  const digits = String(raw || '').replace(/\D+/g, '')
  return digits.length >= 10 && digits.length <= 15 ? digits : FALLBACK_WHATSAPP
}

export function buildWhatsAppUrl(rawNumber, message = '') {
  const number = sanitizeWhatsAppNumber(rawNumber)
  if (!message) return `https://wa.me/${number}`
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}

export function buildTelUrl(phone) {
  const raw = String(phone || '').trim()
  const hasPlus = raw.startsWith('+')
  const digits = raw.replace(/\D+/g, '')
  if (!digits) return ''
  return `tel:${hasPlus ? '+' : ''}${digits}`
}

export function buildMailtoUrl(email) {
  const cleaned = String(email || '').trim()
  if (!cleaned || /[\s?&#\r\n]/.test(cleaned) || !cleaned.includes('@')) return ''
  return `mailto:${cleaned}`
}
