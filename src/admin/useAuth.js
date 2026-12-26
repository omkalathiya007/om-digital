// src/admin/useAuth.js — Supabase Auth hook with server-verified user & admin check
import { useState, useEffect } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

async function verifyAdminStatus(sessionUser) {
  if (!sessionUser || !isSupabaseConfigured) return { user: null, isAdmin: false }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser()
    if (userErr || !userData?.user) {
      return { user: null, isAdmin: false }
    }

    const { data: isAdmin, error: rpcErr } = await supabase.rpc('is_admin')
    if (rpcErr) {
      // If RPC is unavailable in a fresh local setup, deny admin access safely
      return { user: userData.user, isAdmin: false }
    }

    return { user: userData.user, isAdmin: isAdmin === true }
  } catch {
    return { user: null, isAdmin: false }
  }
}

export function useAuth() {
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    let reqSeq = 0
    let deferredTimer = null

    const resolveSession = async (sessionUser) => {
      const seq = ++reqSeq
      const res = await verifyAdminStatus(sessionUser)
      if (!active || seq !== reqSeq) return
      setUser(res.user)
      setIsAdmin(res.isAdmin)
      setLoading(false)
    }

    supabase.auth
      .getSession()
      .then((result) => {
        if (!active) return
        resolveSession(result?.data?.session?.user ?? null)
      })
      .catch(() => {
        if (!active) return
        setUser(null)
        setIsAdmin(false)
        setLoading(false)
      })

    const { data: subData } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer async auth/RPC calls outside the callback to avoid Supabase v2 lock deadlocks
      if (deferredTimer !== null) window.clearTimeout(deferredTimer)
      deferredTimer = window.setTimeout(() => {
        deferredTimer = null
        if (!active) return
        resolveSession(session?.user ?? null)
      }, 0)
    })

    return () => {
      active = false
      if (deferredTimer !== null) window.clearTimeout(deferredTimer)
      subData?.subscription?.unsubscribe()
    }
  }, [])

  return { user, isAdmin, loading }
}
