import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from './AuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type AuthPageProps = { mode: 'login' | 'signup' }

export function AuthPage({ mode }: AuthPageProps) {
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { session, profile, loading } = useAuth()

  useEffect(() => {
    if (session && profile && !loading) navigate('/workspace', { replace: true })
  }, [session, profile, loading, navigate])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!supabase) return setError('Add Supabase URL and publishable key to .env.local to enable account access.')
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: `${window.location.origin}/login`,
          },
        })
        if (authError) throw authError
        if (!data.session) setMessage('Check your inbox for the confirmation link to finish creating your account.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
        navigate('/workspace', { replace: true })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Account request failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const signingUp = mode === 'signup'
  return (
    <AuthLayout>
      <p className="eyebrow"><span>01</span> Secure account access</p>
      <h1 className="auth-title">{signingUp ? <>Start with<br /><em>your story.</em></> : <>Welcome<br /><em>back.</em></>}</h1>
      <p className="auth-intro">{signingUp ? 'Create a customer account to begin a relocation assessment.' : 'Sign in to continue to your relocation workspace.'}</p>
      <form className="auth-form" onSubmit={submit}>
        {signingUp && <label>Full name<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required /></label>}
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        {!signingUp && <Link className="form-side-link" to="/forgot-password">Forgot password?</Link>}
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        {message && <p className="form-message" role="status">{message}</p>}
        {!isSupabaseConfigured && <p className="form-message">Account access activates when Supabase credentials are configured.</p>}
        <button className="primary-button" disabled={busy} type="submit">{busy ? 'Please wait…' : signingUp ? 'Create customer account' : 'Sign in'}<span aria-hidden="true">↗</span></button>
      </form>
      <p className="auth-switch">{signingUp ? 'Already have an account?' : 'New to Waypoint?'} <Link to={signingUp ? '/login' : '/signup'}>{signingUp ? 'Sign in' : 'Create account'}</Link></p>
      <p className="auth-note">Customer self-registration creates a customer role. Reviewer and business owner access is invitation-only.</p>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!supabase) return setError('Add Supabase URL and publishable key to .env.local to enable account access.')
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/update-password`,
      })
      if (authError) throw authError
      setMessage('If an account uses that address, a password reset link will arrive shortly.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The reset request could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  return <AuthLayout>
    <p className="eyebrow"><span>02</span> Account recovery</p>
    <h1 className="auth-title">Reset your<br /><em>password.</em></h1>
    <p className="auth-intro">Enter your account email and we’ll send a secure reset link if it matches an account.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      <button className="primary-button" disabled={busy} type="submit">{busy ? 'Sending…' : 'Send reset link'}<span aria-hidden="true">↗</span></button>
    </form>
    <p className="auth-switch"><Link to="/login">Return to sign in</Link></p>
  </AuthLayout>
}

export function UpdatePasswordPage() {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!supabase) return setError('Supabase is not configured.')
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.updateUser({ password })
      if (authError) throw authError
      setMessage('Password updated. You can now sign in with your new password.')
      await supabase.auth.signOut()
      window.setTimeout(() => navigate('/login', { replace: true }), 1400)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The password could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  return <AuthLayout>
    <p className="eyebrow"><span>03</span> Account recovery</p>
    <h1 className="auth-title">Choose a<br /><em>new password.</em></h1>
    <p className="auth-intro">Open this page from the password reset email before setting a new password.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>New password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      <button className="primary-button" disabled={busy} type="submit">{busy ? 'Updating…' : 'Update password'}<span aria-hidden="true">↗</span></button>
    </form>
  </AuthLayout>
}

function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="page-grid auth-page">
    <header className="topbar auth-topbar">
      <Link className="wordmark" to="/" aria-label="Waypoint home"><span className="wordmark-mark" aria-hidden="true">W</span><span>WAYPOINT<span className="wordmark-period">.</span></span></Link>
      <span className="nav-label">RELOCATION ASSESSMENT</span>
      <Link className="back-link" to="/">← Back to overview</Link>
    </header>
    <section className="auth-layout">
      <div className="auth-content">{children}</div>
      <aside className="auth-aside">
        <div className="aside-grid" aria-hidden="true"><span>WP</span><span>01/03</span><strong>Move<br />with<br /><em>clarity.</em></strong><i>PROFILE — EVIDENCE — REVIEW</i></div>
        <p>Every recommendation is grounded in your details, supporting evidence, and an authorized assessor’s review.</p>
      </aside>
    </section>
    <footer className="footer"><span>WAYPOINT · ACCOUNT ACCESS</span><span>ROLE CONTROLLED ACCESS</span><span>© 2026 WAYPOINT</span></footer>
  </main>
}
