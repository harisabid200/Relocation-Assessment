import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { getCustomerApplication, saveCustomerApplicationProfile } from './applicationApi'
import type { ApplicationProfile, CustomerApplication } from './applicationTypes'
import { ApplicationDocumentsPanel } from './ApplicationDocumentsPanel'
import { PaymentPanel } from './PaymentPanel'

const steps = ['Personal', 'Education & work', 'Family & languages', 'Budget & plans', 'Documents']

export function ApplicationProfileForm() {
  const { applicationId = '' } = useParams()
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [application, setApplication] = useState<CustomerApplication | null>(null)
  const [form, setForm] = useState<ApplicationProfile | null>(null)
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!profile) return
    let active = true
    void getCustomerApplication(applicationId, profile.id).then((record) => {
      if (!active) return
      setApplication(record)
      setForm(record.profile)
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Application could not be opened.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applicationId, profile])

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

  if (loading) return <main className="page-grid"><p className="dashboard-state">Loading application…</p></main>
  if (!profile) return <main className="page-grid"><p className="route-error" role="alert">Your account profile could not be loaded.</p></main>
  if (!application || !form) return <main className="page-grid"><p className="route-error" role="alert">{error || 'Application could not be opened.'}<br /><Link to="/customer">Return to applications</Link></p></main>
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
            {step < steps.length - 1 ? <button type="button" className="primary-button" onClick={() => void nextStep()} disabled={!editable || busy}>Save & continue <span aria-hidden="true">↗</span></button> : <button type="button" className="primary-button" onClick={() => { void save().then((saved) => { if (saved) navigate('/customer') }) }} disabled={!editable || busy}>Save and return <span aria-hidden="true">↗</span></button>}
          </div>
        </div>
      </form>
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
