import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth, type AppRole } from './AuthContext'
import { supabase } from '../lib/supabase'

export function OwnerInvitePage() {
  const { profile, signOut } = useAuth()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Exclude<AppRole, 'customer'>>('reviewer')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!supabase) return setError('Supabase is not configured.')
    setBusy(true)
    try {
      const { error: functionError } = await supabase.functions.invoke('invite-user', {
        body: { email: email.trim(), role },
      })
      if (functionError) throw functionError
      setMessage(`Invitation sent to ${email.trim()}.`)
      setEmail('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invitation could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Business Owner'} onSignOut={signOut} />
    <section className="workspace-content">
      <p className="eyebrow"><span>01</span> Business owner · access</p>
      <h1 className="workspace-title">Invite a<br /><em>colleague.</em></h1>
      <p className="hero-description">Send a secure invitation to a reviewer or another business owner. Role assignment happens on the trusted server.</p>
      <form className="auth-form owner-invite-form" onSubmit={submit}>
        <label>Work email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Account role<select value={role} onChange={(event) => setRole(event.target.value as Exclude<AppRole, 'customer'>)}><option value="reviewer">Reviewer / Assessor</option><option value="business_owner">Business Owner</option></select></label>
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        {message && <p className="form-message" role="status">{message}</p>}
        <button className="primary-button" disabled={busy} type="submit">{busy ? 'Sending…' : 'Send invitation'}<span aria-hidden="true">↗</span></button>
      </form>
    </section>
  </main>
}

export function WorkspaceHeader({ name, onSignOut }: { name: string; onSignOut: () => Promise<void> }) {
  return <header className="topbar workspace-topbar">
    <Link className="wordmark" to="/" aria-label="Waypoint home"><span className="wordmark-mark" aria-hidden="true">W</span><span>WAYPOINT<span className="wordmark-period">.</span></span></Link>
    <span className="nav-label">ASSESSMENT WORKSPACE</span>
    <button className="signout-button" onClick={() => void onSignOut()}>Sign out · {name}</button>
  </header>
}
