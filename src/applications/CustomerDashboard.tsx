import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { DashboardLayout, DashboardMetrics } from '../auth/DashboardLayout'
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

const navigation = [
  { label: 'Overview', to: '/customer' },
  { label: 'My applications', to: '#applications', anchor: true },
]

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
    } catch {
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

  if (!profile || profile.role !== 'customer') return null
  const inProgress = applications.filter((application) => application.status !== 'completed').length
  const needsAttention = applications.filter((application) => application.status === 'info_requested').length
  const reportsReady = applications.filter((application) => application.status === 'completed').length

  return <DashboardLayout profile={profile} onSignOut={signOut} navigation={navigation}>
    <section className="dashboard-view">
      <header className="dashboard-page-heading">
        <div>
          <p className="dashboard-overline">Customer / Overview</p>
          <h1>Your assessments</h1>
          <p>Continue an application or review a released report.</p>
        </div>
        <button className="primary-button" onClick={() => void startApplication()} disabled={busy || loadFailed}>
          {busy ? 'Opening…' : 'Start an application'}
        </button>
      </header>

      {error && <p className="form-message is-error dashboard-action-error" role="alert">{error}</p>}
      {loading ? <p className="dashboard-loading" role="status">Loading your applications…</p> : loadFailed ? <LoadError message="Your applications could not be loaded." onRetry={() => void refresh()} /> : <>
        <DashboardMetrics metrics={[
          { label: 'Applications', value: applications.length },
          { label: 'In progress', value: inProgress },
          { label: 'Needs your attention', value: needsAttention },
          { label: 'Reports ready', value: reportsReady },
        ]} />

        <section className="dashboard-panel" id="applications">
          <div className="dashboard-panel-heading">
            <div><h2>My applications</h2><p>Each application contains its own profile, evidence, and assessment.</p></div>
            {applications.length > 0 && <button className="dashboard-inline-button" onClick={() => void startApplication()} disabled={busy}>New application</button>}
          </div>
          {applications.length === 0 ? <div className="dashboard-empty">
            <h3>No applications yet</h3>
            <p>Your applications will appear here after you create one.</p>
            <button className="secondary-button" onClick={() => void startApplication()} disabled={busy}>Start your first application</button>
          </div> : <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Application</th><th>Created</th><th>Status</th><th></th></tr></thead>
              <tbody>{applications.map((application) => <tr key={application.id}>
                <td><Link to={`/customer/applications/${application.id}`}>Relocation assessment</Link></td>
                <td>{new Date(application.created_at).toLocaleDateString()}</td>
                <td><span className={`dashboard-status status-${application.status}`}><i />{statusLabels[application.status]}</span></td>
                <td><Link className="dashboard-inline-link" to={`/customer/applications/${application.id}`}>{application.status === 'completed' ? 'View report' : 'Open'}</Link></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
        <p className="dashboard-footnote">A report is visible after an authorized assessor approves its release.</p>
      </>}
    </section>
  </DashboardLayout>
}
