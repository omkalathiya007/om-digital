// src/admin/useAuth.js — Supabase Auth hook with server-verified user & admin check
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

async function verifyAdminStatus(sessionUser) {
  if (!sessionUser) return { user: null, isAdmin: false }

  const { data: userData, error: userErr } = await supabase.auth.getUser()
  if (userErr || !userData?.user) {
    return { user: null, isAdmin: false }
  }

  const { data: isAdmin, error: rpcErr } = await supabase.rpc('is_admin')
  if (rpcErr) {
    // If RPC is unavailable in a fresh local setup, deny admin access safely
    return { user: userData.user, isAdmin: false }
  }

  return { user: userData.user, isAdmin: Boolean(isAdmin) }
}

export function useAuth() {
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      const res = await verifyAdminStatus(session?.user ?? null)
      if (!active) return
      setUser(res.user)
      setIsAdmin(res.isAdmin)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const res = await verifyAdminStatus(session?.user ?? null)
        if (!active) return
        setUser(res.user)
        setIsAdmin(res.isAdmin)
        setLoading(false)
      }
    )

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return { user, isAdmin, loading }
}
