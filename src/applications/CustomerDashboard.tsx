import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { LoadError } from '../ui/LoadError'
import { createCustomerApplication, listCustomerApplications } from './applicationApi'
import type { CustomerApplication } from './applicationTypes'

const statusLabels: Record<CustomerApplication['status'], string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  in_review: 'In review',
  info_requested: 'Information requested',
  completed: 'Report ready',
}

export function CustomerDashboard() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [applications, setApplications] = useState<CustomerApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  const refresh = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      setApplications(await listCustomerApplications(profile.id))
    } catch (cause) {
      setApplications([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => { void refresh() }, [refresh])

  async function startApplication() {
    if (!profile) return
    setBusy(true)
    setError('')
    try {
      const application = await createCustomerApplication(profile.id)
      navigate(`/customer/applications/${application.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A new application could not be created.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Customer'} onSignOut={signOut} />
    <section className="customer-dashboard">
      <div className="customer-heading">
        <div>
          <p className="eyebrow"><span>01</span> Customer workspace</p>
          <h1 className="workspace-title">Your next move<br /><em>starts here.</em></h1>
          <p className="hero-description">Keep your relocation assessments and reports together. You can create more than one application.</p>
        </div>
        <button className="primary-button new-application-button" onClick={() => void startApplication()} disabled={busy || loadFailed}>
          {busy ? 'Opening…' : 'Start an application'}<span aria-hidden="true">↗</span>
        </button>
      </div>

      {error && <p className="form-message is-error dashboard-error" role="alert">{error}</p>}
      {!loading && !loadFailed && <div className="application-list-heading"><span>YOUR APPLICATIONS</span><span>{applications.length.toString().padStart(2, '0')} TOTAL</span></div>}
      {loading ? <p className="dashboard-state" role="status">Loading your applications…</p> : loadFailed ? <LoadError message="Your applications could not be loaded." onRetry={() => void refresh()} /> : applications.length === 0 ? (
        <div className="application-empty">
          <span className="step-number">NO APPLICATIONS YET</span>
          <h2>A considered start.</h2>
          <p>Create a draft, then add your profile details and evidence as you go.</p>
          <button className="text-button" onClick={() => void startApplication()} disabled={busy}>Create your first draft <span aria-hidden="true">↗</span></button>
        </div>
      ) : (
        <div className="application-list">
          {applications.map((application, index) => (
            <Link className="application-row" key={application.id} to={`/customer/applications/${application.id}`}>
              <span className="application-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="application-summary"><strong>Relocation assessment</strong><small>Started {new Date(application.created_at).toLocaleDateString()}</small></span>
              <span className={`application-status status-${application.status}`}><i />{statusLabels[application.status]}</span>
              <span className="application-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      )}
      <p className="dashboard-footnote">A report is only visible after an authorized assessor approves its release.</p>
    </section>
  </main>
}
