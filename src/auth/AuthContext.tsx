import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export type AppRole = 'customer' | 'reviewer' | 'business_owner'

export type UserProfile = {
  id: string
  email: string
  display_name: string
  role: AppRole
}

type AuthContextValue = {
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  authLoadFailed: boolean
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authLoadFailed, setAuthLoadFailed] = useState(false)
  const profileUserId = useRef<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true

    const loadProfile = async (userId: string) => {
      const { data, error } = await client
        .from('profiles')
        .select('id,email,display_name,role')
        .eq('id', userId)
        .single()
      if (!active) return
      setProfile(error ? null : (data as UserProfile))
      profileUserId.current = error ? null : userId
      setAuthLoadFailed(Boolean(error))
      setLoading(false)
    }

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        setAuthLoadFailed(true)
        setLoading(false)
        return
      }
      setSession(data.session)
      if (data.session) void loadProfile(data.session.user.id)
      else {
        setAuthLoadFailed(false)
        setLoading(false)
      }
    }).catch(() => {
      if (!active) return
      setAuthLoadFailed(true)
      setLoading(false)
    })

    const { data: authListener } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      if (nextSession) {
        // Supabase refreshes tokens when the browser regains focus. Keep the
        // already-loaded profile so that routine refreshes do not blank routes.
        if (profileUserId.current === nextSession.user.id && event !== 'USER_UPDATED') return
        profileUserId.current = null
        setProfile(null)
        setAuthLoadFailed(false)
        setLoading(true)
        queueMicrotask(() => void loadProfile(nextSession.user.id))
      }
      else {
        profileUserId.current = null
        setProfile(null)
        setAuthLoadFailed(false)
        setLoading(false)
      }
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    session,
    profile,
    loading,
    authLoadFailed,
    signOut: async () => {
      if (!supabase) return
      await supabase.auth.signOut()
    },
    refreshProfile: async () => {
      if (!supabase) return
      setLoading(true)
      setAuthLoadFailed(false)
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        setSession(sessionData.session)
        if (!sessionData.session) {
          profileUserId.current = null
          setProfile(null)
          return
        }
        const { data, error } = await supabase
          .from('profiles')
          .select('id,email,display_name,role')
          .eq('id', sessionData.session.user.id)
          .single()
        if (error) {
          profileUserId.current = null
          setProfile(null)
          setAuthLoadFailed(true)
        } else {
          profileUserId.current = sessionData.session.user.id
          setProfile(data as UserProfile)
        }
      } catch {
        profileUserId.current = null
        setProfile(null)
        setAuthLoadFailed(true)
      } finally {
        setLoading(false)
      }
    },
  }), [session, profile, loading, authLoadFailed])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
