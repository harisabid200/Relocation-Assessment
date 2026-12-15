import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { getCustomerApplication, saveCustomerApplicationProfile } from './applicationApi'
import type { ApplicationProfile, CustomerApplication } from './applicationTypes'
import { ApplicationDocumentsPanel } from './ApplicationDocumentsPanel'
import { PaymentPanel } from './PaymentPanel'
import { LoadError } from '../ui/LoadError'
import { getAssessmentReport, listApplicationMessages, resubmitRequestedApplication, type ApplicationMessage, type Assessment } from '../review/reviewApi'

const steps = ['Personal', 'Education & work', 'Family & languages', 'Budget & plans', 'Documents']

export function ApplicationProfileForm() {
  const { applicationId = '' } = useParams()
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [application, setApplication] = useState<CustomerApplication | null>(null)
  const [messages, setMessages] = useState<ApplicationMessage[]>([])
  const [report, setReport] = useState<Assessment | null>(null)
  const [form, setForm] = useState<ApplicationProfile | null>(null)
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!profile) return
    let active = true
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const record = await getCustomerApplication(applicationId, profile.id)
        if (!active) return
        let requestedMessages: ApplicationMessage[] = []
        let releasedReport: Assessment | null = null
        if (record.status === 'info_requested') {
          requestedMessages = await listApplicationMessages(record.id)
          if (!active) return
        }
        if (record.status === 'completed') {
          releasedReport = await getAssessmentReport(record.id)
          if (!active) return
        }
        setApplication(record)
        setForm(record.profile)
        setMessages(requestedMessages)
        setReport(releasedReport)
      } catch {
        if (active) setError('Application details could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [applicationId, profile, retryCount])

  function update(group: keyof ApplicationProfile, key: string, value: string) {
    if (!form) return
    if (group === 'languages') {
      setForm({ ...form, languages: value })
      return
    }
    setForm({ ...form, [group]: { ...(form[group] as object), [key]: value } } as ApplicationProfile)
  }

  async function save(event?: FormEvent<HTMLFormElement>): Promise<boolean> {
    event?.preventDefault()
    if (!form || !application || !profile) return false
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await saveCustomerApplicationProfile(application.id, form)
      setApplication(saved)
      setNotice('Draft saved.')
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft could not be saved.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function nextStep() {
    if (await save()) setStep((current) => Math.min(current + 1, steps.length - 1))
  }

  async function resubmit() {
    if (!form || !application) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await saveCustomerApplicationProfile(application.id, form)
      await resubmitRequestedApplication(application.id)
      setApplication({ ...saved, status: 'in_review' })
      setMessages([])
      setNotice('Your updated application has been sent back to the assessor.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The application could not be resubmitted.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <main className="page-grid"><p className="dashboard-state">Loading application…</p></main>
  if (!profile) return <main className="page-grid"><p className="route-error" role="alert">Your account profile could not be loaded.</p></main>
  if (!application || !form) return <main className="page-grid"><LoadError message={error || 'Application details could not be loaded.'} onRetry={() => setRetryCount((count) => count + 1)} /><p><Link to="/customer">Return to applications</Link></p></main>
  if (application.status === 'completed') {
    if (!report) return <main className="workspace-page page-grid"><WorkspaceHeader name={profile.display_name || profile.email} onSignOut={signOut} /><p className="route-error" role="alert">{error || 'The released report could not be loaded.'}<br /><Link to="/customer">Return to applications</Link></p></main>
    return <AssessmentReportPage application={application} report={report} customerName={profile.display_name || profile.email} onSignOut={signOut} />
  }
  const editable = application.status === 'draft' || application.status === 'info_requested'

  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Customer'} onSignOut={signOut} />
    <section className="application-form-page">
      <Link className="back-link application-back" to="/customer">← All applications</Link>
      <div className="application-form-heading">
        <div><p className="eyebrow"><span>02</span> Application profile</p><h1>Start with<br /><em>your details.</em></h1></div>
        <span className={`application-status status-${application.status}`}><i />{application.status.replace('_', ' ')}</span>
      </div>
      {!editable && <p className="form-message">This application is {application.status.replace('_', ' ')}. Profile edits are disabled until an assessor requests more information.</p>}
      {application.status === 'info_requested' && <section className="customer-information-request">
        <h2>Information requested by your assessor</h2>
        <p>Review the request, update your profile or evidence, and resubmit when ready.</p>
        {messages.map((item) => <blockquote key={item.id}>{item.message}<small>{new Date(item.created_at).toLocaleString()}</small></blockquote>)}
      </section>}
      <div className="form-progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
        {steps.map((label, index) => <button key={label} type="button" className={index === step ? 'progress-step is-current' : index < step ? 'progress-step is-done' : 'progress-step'} onClick={() => index <= step && setStep(index)} disabled={!editable || index > step}><span>0{index + 1}</span>{label}</button>)}
      </div>
      <form className="profile-step-form" onSubmit={(event) => void save(event)}>
        {step === 0 && <>
          <div className="form-section-label"><span>01 / PERSONAL INFORMATION</span><span>Choose “Unknown” if you’re unsure.</span></div>
          <div className="form-fields">
            <Field label="Exact age (years)"><Input type="number" min="0" step="1" value={form.personal.age} onChange={(value) => update('personal', 'age', value)} disabled={!editable} placeholder="Enter age in years" /></Field>
            <Field label="Current country"><Input value={form.personal.currentCountry} onChange={(value) => update('personal', 'currentCountry', value)} disabled={!editable} placeholder="Country where you live now" /></Field>
            <Field label="Citizenship(s)" wide><Input value={form.personal.citizenships} onChange={(value) => update('personal', 'citizenships', value)} disabled={!editable} placeholder="List all relevant citizenships" /></Field>
          </div>
        </>}
        {step === 1 && <>
          <div className="form-section-label"><span>02 / EDUCATION & WORK</span><span>Include your most relevant qualification and experience.</span></div>
          <div className="form-fields">
            <Field label="Highest education level"><Select value={form.education.highestLevel} onChange={(value) => update('education', 'highestLevel', value)} disabled={!editable} options={['', 'Secondary school', 'Diploma / trade qualification', 'Bachelor’s degree', 'Master’s degree', 'Doctoral degree', 'Other', 'Unknown']} /></Field>
            <Field label="Field of study"><Input value={form.education.fieldOfStudy} onChange={(value) => update('education', 'fieldOfStudy', value)} disabled={!editable} placeholder="e.g. Civil engineering" /></Field>
            <Field label="Qualification country"><Input value={form.education.qualificationCountry} onChange={(value) => update('education', 'qualificationCountry', value)} disabled={!editable} placeholder="Country" /></Field>
            <Field label="Completion year"><Input value={form.education.completionYear} onChange={(value) => update('education', 'completionYear', value)} disabled={!editable} placeholder="YYYY or Unknown" /></Field>
            <Field label="Current / most recent occupation"><Input value={form.work.occupation} onChange={(value) => update('work', 'occupation', value)} disabled={!editable} placeholder="Job title or occupation" /></Field>
            <Field label="Relevant work experience"><Select value={form.work.experienceRange} onChange={(value) => update('work', 'experienceRange', value)} disabled={!editable} options={['', 'Under 1 year', '1–3 years', '4–7 years', '8–12 years', '13+ years', 'Unknown']} /></Field>
            <Field label="Employment status"><Select value={form.work.employmentStatus} onChange={(value) => update('work', 'employmentStatus', value)} disabled={!editable} options={['', 'Employed', 'Self-employed', 'Unemployed', 'Studying', 'Other', 'Unknown']} /></Field>
          </div>
        </>}
        {step === 2 && <>
          <div className="form-section-label"><span>03 / FAMILY & LANGUAGES</span><span>Include people who may relocate with you.</span></div>
          <div className="form-fields">
            <Field label="Family status"><Select value={form.family.familyStatus} onChange={(value) => update('family', 'familyStatus', value)} disabled={!editable} options={['', 'Single', 'Married', 'Partnered', 'Separated / divorced', 'Widowed', 'Unknown']} /></Field>
            <Field label="Dependants"><Select value={form.family.dependants} onChange={(value) => update('family', 'dependants', value)} disabled={!editable} options={['', '0', '1', '2', '3', '4+', 'Unknown']} /></Field>
            <Field label="Will family accompany you?"><Select value={form.family.accompanyingFamily} onChange={(value) => update('family', 'accompanyingFamily', value)} disabled={!editable} options={['', 'Yes', 'No', 'Undecided', 'Unknown']} /></Field>
            <Field label="Languages and proficiency" wide><textarea value={form.languages} onChange={(event) => update('languages', 'languages', event.target.value)} disabled={!editable} placeholder="One per line, e.g. Urdu — native; English — B2" rows={4} /></Field>
          </div>
        </>}
        {step === 3 && <>
          <div className="form-section-label"><span>04 / BUDGET & PLANS</span><span>Use the currency that matches your available funds.</span></div>
          <div className="form-fields">
            <Field label="Approximate available budget"><Input type="number" min="0" step="any" value={form.finances.budgetAmount} onChange={(value) => update('finances', 'budgetAmount', value)} disabled={!editable} placeholder="Amount" /></Field>
            <Field label="Budget currency"><Input value={form.finances.budgetCurrency} onChange={(value) => update('finances', 'budgetCurrency', value.toUpperCase().slice(0, 3))} disabled={!editable} placeholder="3-letter code, e.g. PKR" /></Field>
            <Field label="Funding plan"><Select value={form.finances.fundingPlan} onChange={(value) => update('finances', 'fundingPlan', value)} disabled={!editable} options={['', 'Personal savings', 'Family / sponsor support', 'Loan', 'Mixed sources', 'Other', 'Unknown']} /></Field>
            <Field label="Preferred destination countries" wide><Input value={form.preferences.destinationCountries} onChange={(value) => update('preferences', 'destinationCountries', value)} disabled={!editable} placeholder="Optional; separate countries with commas" /></Field>
            <Field label="Preferred relocation timeline"><Select value={form.preferences.relocationTimeline} onChange={(value) => update('preferences', 'relocationTimeline', value)} disabled={!editable} options={['', 'Within 6 months', '6–12 months', '1–2 years', 'More than 2 years', 'Flexible', 'Unknown']} /></Field>
          </div>
        </>}
        {step === 4 && <>
          <ApplicationDocumentsPanel applicationId={application.id} userId={profile.id} profile={form} editable={editable} />
          <PaymentPanel applicationId={application.id} status={application.status} onPaid={() => setApplication({ ...application, status: 'submitted' })} />
        </>}
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        {notice && <p className="form-message" role="status">{notice}</p>}
        <div className="profile-form-actions">
          <button type="button" className="secondary-button" onClick={() => void save()} disabled={!editable || busy}>{busy ? 'Saving…' : 'Save draft'}</button>
          <div>
            {step > 0 && <button type="button" className="text-button" onClick={() => setStep((current) => current - 1)}>← Previous</button>}
            {step < steps.length - 1 ? <button type="button" className="primary-button" onClick={() => void nextStep()} disabled={!editable || busy}>Save & continue <span aria-hidden="true">↗</span></button> : application.status === 'info_requested' ? <button type="button" className="primary-button" onClick={() => void resubmit()} disabled={busy}>{busy ? 'Resubmitting…' : 'Resubmit for review'} <span aria-hidden="true">↗</span></button> : <button type="button" className="primary-button" onClick={() => { void save().then((saved) => { if (saved) navigate('/customer') }) }} disabled={!editable || busy}>Save and return <span aria-hidden="true">↗</span></button>}
          </div>
        </div>
      </form>
    </section>
  </main>
}

function AssessmentReportPage({ application, report, customerName, onSignOut }: {
  application: CustomerApplication
  report: Assessment
  customerName: string
  onSignOut: () => Promise<void>
}) {
  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={customerName} onSignOut={onSignOut} />
    <section className="customer-report-page">
      <Link className="back-link" to="/customer">← All applications</Link>
      <p className="eyebrow"><span>03</span> Authorized assessor report</p>
      <h1 className="workspace-title">Your assessment<br /><em>is ready.</em></h1>
      <p className="report-release-date">Released {report.released_at ? new Date(report.released_at).toLocaleString() : 'by an authorized assessor'}</p>
      <div className="report-score-card"><span>FINAL ASSESSMENT SCORE</span><strong>{report.final_score?.toFixed(2)} <small>/ 10</small></strong><b>{report.outcome_label}</b><p>Weighted score: {report.computed_score?.toFixed(2)} / 10 · Application created {new Date(application.created_at).toLocaleDateString()}</p></div>
      {report.overall_notes && <section className="report-notes"><div className="rubric-section-heading"><div><span>01</span><h2>Assessor summary</h2></div></div><p>{report.overall_notes}</p></section>}
      <section className="report-options"><div className="rubric-section-heading"><div><span>02</span><h2>Recommended pathways</h2></div></div>
        {[...(report.recommendations ?? [])].sort((a, b) => a.rank - b.rank).map((recommendation) => <article className="report-option-card" key={`${recommendation.rank}-${recommendation.country}`}>
          <span className="report-option-rank">OPTION 0{recommendation.rank}</span>
          <h3>{recommendation.country}</h3>
          <strong>{recommendation.pathway}</strong>
          <p>{recommendation.rationale}</p>
          {recommendation.source_url ? <a href={recommendation.source_url} target="_blank" rel="noreferrer">Official source · checked {recommendation.source_checked_at} ↗</a> : <span>Official source link not provided · checked {recommendation.source_checked_at}</span>}
        </article>)}
      </section>
      <p className="report-disclaimer">This assessment is informational and reflects the evidence and sources reviewed on the dates shown. It is not legal advice, a guarantee of eligibility, or an application filing service.</p>
    </section>
  </main>
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={wide ? 'profile-field is-wide' : 'profile-field'}><span>{label}</span>{children}</label>
}

function Input({ value, onChange, disabled, placeholder, type = 'text', min, step }: { value: string; onChange: (value: string) => void; disabled: boolean; placeholder?: string; type?: string; min?: string; step?: string }) {
  return <input type={type} min={min} step={step} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} placeholder={placeholder} />
}

function Select({ value, onChange, disabled, options }: { value: string; onChange: (value: string) => void; disabled: boolean; options: string[] }) {
  return <select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>{options.map((option, index) => <option key={`${option}-${index}`} value={index === 0 ? '' : option}>{index === 0 ? 'Select an option' : option}</option>)}</select>
}
