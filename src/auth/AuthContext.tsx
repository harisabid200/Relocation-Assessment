import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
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
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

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
      setLoading(false)
    }

    void client.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) void loadProfile(data.session.user.id)
      else setLoading(false)
    })

    const { data: authListener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setProfile(null)
      if (nextSession) {
        setLoading(true)
        queueMicrotask(() => void loadProfile(nextSession.user.id))
      }
      else setLoading(false)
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
    signOut: async () => {
      if (!supabase) return
      await supabase.auth.signOut()
    },
    refreshProfile: async () => {
      if (!supabase || !session) return
      const { data, error } = await supabase
        .from('profiles')
        .select('id,email,display_name,role')
        .eq('id', session.user.id)
        .single()
      if (!error) setProfile(data as UserProfile)
    },
  }), [session, profile, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
