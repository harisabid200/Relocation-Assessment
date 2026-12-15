import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { LoadError } from '../ui/LoadError'
import { assignApplication, listOwnerAssignmentCases, listReviewers, type ReviewerAccount } from './reviewApi'

export function OwnerAssignmentPage() {
  const { profile, signOut } = useAuth()
  const [applications, setApplications] = useState<Awaited<ReturnType<typeof listOwnerAssignmentCases>>>([])
  const [reviewers, setReviewers] = useState<ReviewerAccount[]>([])
  const [selection, setSelection] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      const [rows, reviewerRows] = await Promise.all([listOwnerAssignmentCases(), listReviewers()])
      setApplications(rows)
      setReviewers(reviewerRows)
      setSelection(Object.fromEntries(rows.map((application) => [application.id, application.assignedReviewerId ?? ''])))
    } catch (cause) {
      setApplications([])
      setReviewers([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  async function assign(applicationId: string) {
    const reviewerId = selection[applicationId]
    if (!reviewerId) return
    setBusyId(applicationId)
    setError('')
    setNotice('')
    try {
      await assignApplication(applicationId, reviewerId)
      setNotice('Reviewer assignment updated.')
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The application could not be assigned.')
    } finally {
      setBusyId('')
    }
  }

  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Business Owner'} onSignOut={signOut} />
    <section className="review-workspace">
      <Link className="back-link" to="/owner">← Business Owner workspace</Link>
      <p className="eyebrow"><span>02</span> Business Owner · reviewer assignments</p>
      <h1 className="workspace-title">Keep the work<br /><em>moving forward.</em></h1>
      <p className="hero-description">The reviewer queue is shared. Reviewers may claim unassigned applications, and you can assign or reassign an application here.</p>
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      {notice && <p className="form-message" role="status">{notice}</p>}
      {!loading && !loadFailed && reviewers.length === 0 && <p className="review-source-note">No reviewers are available. <Link to="/owner/users">Invite a reviewer</Link> before assigning applications.</p>}
      {!loading && !loadFailed && <div className="application-list-heading"><span>ASSESSMENTS NEEDING REVIEW</span><span>{String(applications.length).padStart(2, '0')} TOTAL</span></div>}
      {loading ? <p className="dashboard-state">Loading assignments…</p> : loadFailed ? <LoadError message="Assignments could not be loaded." onRetry={() => void refresh()} /> : applications.length === 0 ? <p className="dashboard-state">No submitted or in-progress applications need assignment.</p> : <div className="owner-assignment-list">
        {applications.map((application) => <article className="owner-assignment-row" key={application.id}>
          <div className="review-queue-main">
            <strong>Relocation assessment</strong>
            <small>Started {new Date(application.created_at).toLocaleDateString()} · {application.profile.personal.currentCountry || 'Current country not provided'} · {application.status.replace('_', ' ')}</small>
          </div>
          <span className="owner-current-reviewer">{application.assignedReviewerName || 'Unclaimed'}</span>
          <select aria-label="Select reviewer" value={selection[application.id] ?? ''} onChange={(event) => setSelection((current) => ({ ...current, [application.id]: event.target.value }))} disabled={reviewers.length === 0 || busyId === application.id}>
            <option value="">Choose reviewer</option>
            {reviewers.map((reviewer) => <option value={reviewer.id} key={reviewer.id}>{reviewer.display_name || reviewer.email}</option>)}
          </select>
          <button className="secondary-button" type="button" disabled={!selection[application.id] || busyId === application.id || reviewers.length === 0} onClick={() => void assign(application.id)}>
            {busyId === application.id ? 'Saving…' : application.assignedReviewerId ? 'Reassign' : 'Assign'}
          </button>
        </article>)}
      </div>}
    </section>
  </main>
}
