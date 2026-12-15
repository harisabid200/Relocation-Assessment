import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { ApplicationDocumentsPanel } from '../applications/ApplicationDocumentsPanel'
import { LoadError } from '../ui/LoadError'
import { DashboardLayout, DashboardMetrics } from '../auth/DashboardLayout'
import {
  getReviewerCase,
  claimApplication,
  listReviewerCases,
  releaseManualAssessment,
  requestApplicationInformation,
  saveManualAssessment,
  type PathwayRecommendation,
  type ReviewerCase,
} from './reviewApi'

const reviewerNavigation = [
  { label: 'Overview', to: '/reviewer' },
  { label: 'Assessment queue', to: '#assessment-queue', anchor: true },
]

export function ReviewerWorkspace() {
  const { applicationId } = useParams()
  return applicationId ? <ReviewerAssessmentPage applicationId={applicationId} /> : <ReviewerQueuePage />
}

function ReviewerQueuePage() {
  const { profile, signOut } = useAuth()
  const [applications, setApplications] = useState<Awaited<ReturnType<typeof listReviewerCases>>>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [countryFilter, setCountryFilter] = useState('')
  const [dateOrder, setDateOrder] = useState<'newest' | 'oldest'>('newest')
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  const refresh = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      setApplications(await listReviewerCases(profile.id))
    } catch (cause) {
      setApplications([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => { void refresh() }, [refresh])

  async function claim(applicationId: string) {
    setBusyId(applicationId)
    setError('')
    try {
      await claimApplication(applicationId)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The application could not be claimed.')
    } finally {
      setBusyId('')
    }
  }

  const filteredApplications = applications
    .filter((application) => statusFilter === 'all' || application.status === statusFilter)
    .filter((application) => application.profile.personal.currentCountry.toLocaleLowerCase().includes(countryFilter.trim().toLocaleLowerCase()))
    .sort((a, b) => dateOrder === 'newest'
      ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      : new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const allUnclaimed = applications.filter((application) => application.status === 'submitted' && !application.assignedToMe)
  const allAssigned = applications.filter((application) => application.assignedToMe)

  if (!profile || profile.role !== 'reviewer') return null

  return <DashboardLayout profile={profile} onSignOut={signOut} navigation={reviewerNavigation}>
    <section className="dashboard-view">
      <header className="dashboard-page-heading">
        <div>
          <p className="dashboard-overline">Reviewer / Overview</p>
          <h1>Assessment queue</h1>
          <p>Claim an unassigned case or continue an assessment assigned to you.</p>
        </div>
        <button className="secondary-button" type="button" onClick={() => void refresh()} disabled={loading}>Refresh queue</button>
      </header>

      {error && <p className="form-message is-error dashboard-action-error" role="alert">{error}</p>}
      {loading ? <p className="dashboard-loading" role="status">Loading assessment queue…</p> : loadFailed ? <LoadError message="The assessment queue could not be loaded." onRetry={() => void refresh()} /> : <>
        <DashboardMetrics metrics={[
          { label: 'Assigned to me', value: allAssigned.length },
          { label: 'Available to claim', value: allUnclaimed.length },
          { label: 'In review', value: allAssigned.filter((item) => item.status === 'in_review').length },
          { label: 'Waiting for customer', value: allAssigned.filter((item) => item.status === 'info_requested').length },
        ]} />

        <section className="dashboard-panel" id="assessment-queue">
          <div className="dashboard-panel-heading">
            <div><h2>Cases</h2><p>Review status, current country, and assignment.</p></div>
            <div className="dashboard-filters">
              <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All active</option><option value="submitted">Unclaimed</option><option value="in_review">In review</option><option value="info_requested">Information requested</option></select></label>
              <label>Country<input value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)} placeholder="Filter by country" /></label>
              <label>Order<select value={dateOrder} onChange={(event) => setDateOrder(event.target.value as 'newest' | 'oldest')}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
            </div>
          </div>
          {filteredApplications.length === 0 ? <p className="dashboard-empty">{applications.length === 0 ? 'No cases are currently assigned or available to claim.' : 'No cases match these filters.'}</p> : <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Assessment</th><th>Current country</th><th>Status</th><th></th></tr></thead>
              <tbody>{filteredApplications.map((application) => <tr key={application.id}>
                <td>{new Date(application.created_at).toLocaleDateString()}</td>
                <td>{application.profile.personal.currentCountry || 'Not provided'}</td>
                <td><span className={`dashboard-status status-${application.status}`}><i />{application.assignedToMe ? application.status.replace(/_/g, ' ') : 'Available to claim'}</span></td>
                <td>{application.assignedToMe
                  ? <Link className="dashboard-inline-link" to={`/reviewer/applications/${application.id}`}>Continue review</Link>
                  : <button className="dashboard-inline-button" type="button" disabled={busyId === application.id} onClick={() => void claim(application.id)}>{busyId === application.id ? 'Claiming…' : 'Claim case'}</button>}
                </td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
      </>}
    </section>
  </DashboardLayout>
}

function ReviewerAssessmentPage({ applicationId }: { applicationId: string }) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [reviewCase, setReviewCase] = useState<ReviewerCase | null>(null)
  const [scores, setScores] = useState<Record<string, string>>({})
  const [recommendations, setRecommendations] = useState<PathwayRecommendation[]>([])
  const [notes, setNotes] = useState('')
  const [overrideScore, setOverrideScore] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [requestMessage, setRequestMessage] = useState('')
  const [requestOpen, setRequestOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      const loaded = await getReviewerCase(applicationId)
      setReviewCase(loaded)
      const savedScores = new Map((loaded.assessment?.criterion_scores ?? []).map((item) => [item.criterion_id, String(item.score)]))
      setScores(Object.fromEntries(loaded.criteria.map((criterion) => [criterion.id, savedScores.get(criterion.id) ?? ''])))
      const savedRecommendations = loaded.assessment?.recommendations ?? []
      setRecommendations(Array.from({ length: 3 }, (_, index) => savedRecommendations[index] ?? blankRecommendation(index + 1)))
      setNotes(loaded.assessment?.overall_notes ?? '')
      setOverrideReason(loaded.assessment?.override_reason ?? '')
      setOverrideScore(loaded.assessment?.override_reason ? String(loaded.assessment?.final_score ?? '') : '')
    } catch (cause) {
      setReviewCase(null)
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [applicationId, retryCount])

  useEffect(() => { void refresh() }, [refresh])

  async function saveAssessment() {
    if (!reviewCase) return
    const scoreValues = reviewCase.criteria.map((criterion) => ({ criterion_id: criterion.id, score: Number(scores[criterion.id]) }))
    if (scoreValues.some((item) => !Number.isFinite(item.score) || item.score < 0 || item.score > 10)) {
      setError('Enter a score from 0 to 10 for every active criterion.')
      return
    }
    const countries = recommendations.map((item) => item.country.trim().toLocaleLowerCase())
    if (recommendations.some((item) => !item.country.trim() || !item.pathway.trim() || !item.rationale.trim()
      || (Boolean(item.source_url.trim()) && !item.source_url.startsWith('https://'))
      || !/^\d{4}-\d{2}-\d{2}$/.test(item.source_checked_at))
      || new Set(countries).size !== 3) {
      setError('Enter three complete pathway options with distinct countries and source check dates. Source links are optional, but provided links must use HTTPS.')
      return
    }
    if (overrideScore.trim() && (!Number.isFinite(Number(overrideScore)) || Number(overrideScore) < 0 || Number(overrideScore) > 10 || !overrideReason.trim())) {
      setError('An override needs a score from 0 to 10 and a reason.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const override = overrideScore.trim() ? Number(overrideScore) : null
      await saveManualAssessment({
        applicationId,
        scores: scoreValues,
        recommendations,
        notes,
        overrideScore: override,
        overrideReason: overrideReason.trim() || null,
      })
      setNotice('Manual assessment saved as a draft. The customer cannot see it until you release the report.')
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The assessment could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  async function sendInformationRequest() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await requestApplicationInformation(applicationId, requestMessage.trim())
      navigate('/reviewer')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The information request could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  async function releaseReport() {
    if (!window.confirm('Release this report to the customer? The customer will be able to see it.')) return
    setBusy(true)
    setError('')
    try {
      await releaseManualAssessment(applicationId)
      navigate('/reviewer')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The report could not be released.')
    } finally {
      setBusy(false)
    }
  }

  function updateRecommendation(index: number, field: keyof PathwayRecommendation, value: string) {
    setRecommendations((current) => current.map((item, itemIndex) => itemIndex === index ? {
      ...item,
      [field]: field === 'rank' ? Number(value) : value,
    } : item))
  }

  if (loading) return <main className="workspace-page page-grid"><WorkspaceHeader name={profile?.display_name || profile?.email || 'Reviewer'} onSignOut={signOut} /><p className="dashboard-state">Loading assessment…</p></main>
  if (!reviewCase) return <main className="workspace-page page-grid"><WorkspaceHeader name={profile?.display_name || profile?.email || 'Reviewer'} onSignOut={signOut} /><section className="review-workspace">{loadFailed ? <LoadError message="Assessment details could not be loaded." onRetry={() => setRetryCount((count) => count + 1)} /> : <p className="route-error">Assessment is unavailable.</p>}<Link to="/reviewer">Return to queue</Link></section></main>

  const isReviewable = reviewCase.application.status === 'in_review'
  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Reviewer'} onSignOut={signOut} />
    <section className="review-workspace">
      <Link className="back-link" to="/reviewer">← Reviewer queue</Link>
      <div className="review-case-heading">
        <div><p className="eyebrow"><span>02</span> Assigned assessment · rubric v{reviewCase.rubricVersionNumber}</p><h1 className="workspace-title">Review the<br /><em>full picture.</em></h1></div>
        <span className={`application-status status-${reviewCase.application.status}`}><i />{reviewCase.application.status.replace('_', ' ')}</span>
      </div>
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      {notice && <p className="form-message" role="status">{notice}</p>}
      <section className="review-profile-card">
        <div className="rubric-section-heading"><div><span>01</span><h2>Applicant details</h2></div></div>
        <div className="review-profile-grid">
          <ReviewFact label="Applicant" value={reviewCase.customer.display_name || 'Name not provided'} />
          <ReviewFact label="Contact email" value={reviewCase.customer.email} />
          <ReviewFact label="Exact age" value={reviewCase.application.profile.personal.age} />
          <ReviewFact label="Citizenship" value={reviewCase.application.profile.personal.citizenships} />
          <ReviewFact label="Current country" value={reviewCase.application.profile.personal.currentCountry} />
          <ReviewFact label="Education" value={[reviewCase.application.profile.education.highestLevel, reviewCase.application.profile.education.fieldOfStudy].filter(Boolean).join(' · ')} />
          <ReviewFact label="Experience" value={[reviewCase.application.profile.work.occupation, reviewCase.application.profile.work.experienceRange].filter(Boolean).join(' · ')} />
          <ReviewFact label="Languages" value={reviewCase.application.profile.languages} />
          <ReviewFact label="Family" value={[reviewCase.application.profile.family.familyStatus, `${reviewCase.application.profile.family.dependants || 'Unknown'} dependants`].join(' · ')} />
          <ReviewFact label="Budget" value={[reviewCase.application.profile.finances.budgetAmount, reviewCase.application.profile.finances.budgetCurrency].filter(Boolean).join(' ')} />
          <ReviewFact label="Timeline" value={reviewCase.application.profile.preferences.relocationTimeline} />
        </div>
      </section>

      <ApplicationDocumentsPanel applicationId={applicationId} userId={reviewCase.application.customer_id} profile={reviewCase.application.profile} editable={false} />

      {reviewCase.application.status === 'info_requested' ? <section className="review-message-card">
        <h2>Waiting for customer information</h2>
        <p>The customer can update the profile and add evidence, then resubmit this application.</p>
        {reviewCase.messages.map((message) => <blockquote key={message.id}>{message.message}<small>Requested {new Date(message.created_at).toLocaleString()}</small></blockquote>)}
      </section> : <>
        <section className="review-assessment-section">
          <div className="rubric-section-heading"><div><span>02</span><h2>Manual scoring</h2></div><span className="rubric-helper">Score each active criterion from 0 to 10.</span></div>
          {reviewCase.criteria.length === 0 ? <p className="form-message is-error">This pinned rubric has no active criteria.</p> : reviewCase.criteria.map((criterion) => <label className="review-score-row" key={criterion.id}>
            <span><strong>{criterion.name}</strong><small>{criterion.description} · {criterion.weight_percent}% weight</small></span>
            <input type="number" min="0" max="10" step="0.1" value={scores[criterion.id] ?? ''} onChange={(event) => setScores((current) => ({ ...current, [criterion.id]: event.target.value }))} disabled={!isReviewable} required />
          </label>)}
          <div className="review-override-grid">
            <label className="profile-field">Override final score (optional)<input type="number" min="0" max="10" step="0.01" value={overrideScore} onChange={(event) => setOverrideScore(event.target.value)} disabled={!isReviewable} placeholder="Weighted score is used by default" /></label>
            <label className="profile-field">Override reason{overrideScore && <span className="review-required">Required with override</span>}<input value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} disabled={!isReviewable} placeholder="Explain why the score changes" /></label>
          </div>
          <label className="profile-field review-notes">Overall assessment notes<textarea rows={4} maxLength={8000} value={notes} onChange={(event) => setNotes(event.target.value)} disabled={!isReviewable} placeholder="Evidence strengths, gaps, and points to verify" /></label>
        </section>

        <section className="review-recommendations-section">
          <div className="rubric-section-heading"><div><span>03</span><h2>Three pathway options</h2></div><span className="rubric-helper">Use three distinct countries. Official source links are optional.</span></div>
          <p className="review-source-note">Recommendations are assessor-entered in this manual workflow. Confirm each source before release; the platform does not verify pathway eligibility.</p>
          {recommendations.map((recommendation, index) => <article className="pathway-entry" key={recommendation.rank}>
            <div className="pathway-entry-heading"><strong>OPTION 0{index + 1}</strong><span>Rank {index + 1}</span></div>
            <div className="form-fields">
              <label className="profile-field">Country<input maxLength={120} value={recommendation.country} onChange={(event) => updateRecommendation(index, 'country', event.target.value)} disabled={!isReviewable} required /></label>
              <label className="profile-field">Pathway name<input maxLength={250} value={recommendation.pathway} onChange={(event) => updateRecommendation(index, 'pathway', event.target.value)} disabled={!isReviewable} required /></label>
              <label className="profile-field is-wide">Why it may fit<textarea rows={3} maxLength={3000} value={recommendation.rationale} onChange={(event) => updateRecommendation(index, 'rationale', event.target.value)} disabled={!isReviewable} required /></label>
              <label className="profile-field is-wide">Official source URL (optional)<input type="url" maxLength={2000} value={recommendation.source_url} onChange={(event) => updateRecommendation(index, 'source_url', event.target.value)} disabled={!isReviewable} placeholder="https://government.example/pathway" /></label>
              <label className="profile-field">Source checked on<input type="date" value={recommendation.source_checked_at} onChange={(event) => updateRecommendation(index, 'source_checked_at', event.target.value)} disabled={!isReviewable} required /></label>
            </div>
          </article>)}
        </section>

        {isReviewable && <div className="review-action-row">
          <button className="secondary-button" type="button" onClick={() => setRequestOpen((open) => !open)} disabled={busy}>Request customer information</button>
          <button className="primary-button" type="button" onClick={() => void saveAssessment()} disabled={busy}>{busy ? 'Saving…' : 'Save assessment draft'} <span aria-hidden="true">↗</span></button>
        </div>}
        {requestOpen && isReviewable && <section className="review-request-panel">
          <label className="profile-field">What should the customer clarify?<textarea rows={4} maxLength={3000} value={requestMessage} onChange={(event) => setRequestMessage(event.target.value)} placeholder="Describe the missing or unclear information" /></label>
          <button className="secondary-button" type="button" onClick={() => void sendInformationRequest()} disabled={busy || !requestMessage.trim()}>{busy ? 'Sending…' : 'Send request and return application'}</button>
        </section>}
        {reviewCase.assessment?.status === 'draft' && isReviewable && <div className="review-release-row">
          <p>Release makes the report visible to the customer and completes this application.</p>
          <button className="primary-button" type="button" onClick={() => void releaseReport()} disabled={busy}>Release reviewed report <span aria-hidden="true">↗</span></button>
        </div>}
      </>}
    </section>
  </main>
}

function ReviewFact({ label, value }: { label: string; value: string }) {
  return <div className="review-fact"><span>{label}</span><strong>{value || 'Not provided'}</strong></div>
}

function blankRecommendation(rank: number): PathwayRecommendation {
  return { rank, country: '', pathway: '', rationale: '', source_url: '', source_checked_at: '' }
}
