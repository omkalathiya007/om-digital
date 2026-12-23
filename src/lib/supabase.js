// src/lib/supabase.js — Supabase client singleton
// This file creates ONE connection to Supabase reused across the whole app.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.warn(
    '⚠️  Supabase env vars missing. ' +
    'Copy .env, fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart.'
  )
}

export const supabase = createClient(
  supabaseUrl  || 'https://placeholder.supabase.co',
  supabaseKey  || 'placeholder-key',
)
