import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from './AuthContext'
import { DashboardLayout, DashboardMetrics } from './DashboardLayout'
import { LoadError } from '../ui/LoadError'
import { getOwnerDashboardSummary, listOwnerAssignmentCases } from '../review/reviewApi'

const navigation = [
  { label: 'Overview', to: '/owner' },
  { label: 'Assignments', to: '/owner/assignments' },
  { label: 'Scoring rubric', to: '/owner/rubric' },
  { label: 'Team access', to: '/owner/users' },
]

type OwnerSummary = Awaited<ReturnType<typeof getOwnerDashboardSummary>>
type OwnerCase = Awaited<ReturnType<typeof listOwnerAssignmentCases>>[number]

export function WorkspacePage() {
  const { profile, signOut } = useAuth()
  const [summary, setSummary] = useState<OwnerSummary | null>(null)
  const [cases, setCases] = useState<OwnerCase[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadFailed(false)
    try {
      const [nextSummary, nextCases] = await Promise.all([getOwnerDashboardSummary(), listOwnerAssignmentCases()])
      setSummary(nextSummary)
      setCases(nextCases)
    } catch {
      setSummary(null)
      setCases([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  if (!profile || profile.role !== 'business_owner') return null

  return <DashboardLayout profile={profile} onSignOut={signOut} navigation={navigation}>
    <section className="dashboard-view">
      <header className="dashboard-page-heading">
        <div>
          <p className="dashboard-overline">Business Owner / Overview</p>
          <h1>Operations overview</h1>
          <p>Track assessments and reviewer capacity.</p>
        </div>
        <Link className="primary-button" to="/owner/assignments">Review assignments</Link>
      </header>

      {loading ? <p className="dashboard-loading" role="status">Loading workspace data…</p> : loadFailed || !summary ? <LoadError message="Business Owner dashboard data could not be loaded." onRetry={() => void refresh()} /> : <>
        <DashboardMetrics metrics={[
          { label: 'In progress', value: summary.inProgress, detail: 'Submitted or under review' },
          { label: 'Reports released', value: summary.completed, detail: 'Completed assessments' },
          { label: 'Reviewers', value: summary.reviewers, detail: 'Available to receive cases' },
        ]} />

        <div className="dashboard-content-grid">
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div><h2>Active assessments</h2><p>Submitted, in review, and awaiting customer information.</p></div>
              <Link className="dashboard-inline-link" to="/owner/assignments">View assignments</Link>
            </div>
            {cases.length === 0 ? <p className="dashboard-empty">There are no active assessments.</p> : <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead><tr><th>Assessment</th><th>Current country</th><th>Status</th><th>Reviewer</th></tr></thead>
                <tbody>{cases.slice(0, 6).map((item) => <tr key={item.id}>
                  <td><Link to="/owner/assignments">Started {new Date(item.created_at).toLocaleDateString()}</Link></td>
                  <td>{item.profile.personal.currentCountry || 'Not provided'}</td>
                  <td><span className={`dashboard-status status-${item.status}`}><i />{item.status.replace(/_/g, ' ')}</span></td>
                  <td>{item.assignedReviewerName || 'Unassigned'}</td>
                </tr>)}</tbody>
              </table>
            </div>}
          </section>

          <aside className="dashboard-panel dashboard-quick-actions">
            <div className="dashboard-panel-heading"><div><h2>Workspace setup</h2><p>Manage the assessment operation.</p></div></div>
            <Link to="/owner/rubric"><span>Scoring configuration</span></Link>
            <Link to="/owner/users"><span>Reviewer and owner access</span></Link>
            <Link to="/owner/assignments"><span>Assign assessment cases</span></Link>
          </aside>
        </div>
      </>}
    </section>
  </DashboardLayout>
}
