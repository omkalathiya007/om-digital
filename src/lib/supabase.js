// src/lib/supabase.js — Supabase client singleton
// This file creates ONE connection to Supabase reused across the whole app.
import { createClient } from '@supabase/supabase-js'

const rawUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim()
const rawKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

let validUrl = ''
if (rawUrl) {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      validUrl = rawUrl
    }
  } catch {
    validUrl = ''
  }
}

export const isSupabaseConfigured = Boolean(validUrl && rawKey)

if (!isSupabaseConfigured && import.meta.env.DEV) {
  console.warn(
    'Supabase env vars missing or invalid. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env and restart.'
  )
}

export const supabase = createClient(
  validUrl || 'https://placeholder.supabase.co',
  rawKey || 'placeholder-key'
)
