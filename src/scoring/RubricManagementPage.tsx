import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceHeader } from '../auth/OwnerInvitePage'
import { LoadError } from '../ui/LoadError'
import {
  activateRubric,
  addCriterion,
  addThreshold,
  getRubricWorkspace,
  removeCriterion,
  removeThreshold,
  startRubricDraft,
  updateCriterion,
  updateThreshold,
  type RubricVersion,
  type ScoringCriterion,
  type ScoreThreshold,
} from './rubricApi'

export function RubricManagementPage() {
  const { profile, signOut } = useAuth()
  const [versions, setVersions] = useState<RubricVersion[]>([])
  const [active, setActive] = useState<RubricVersion | null>(null)
  const [draft, setDraft] = useState<RubricVersion | null>(null)
  const [criteria, setCriteria] = useState<ScoringCriterion[]>([])
  const [thresholds, setThresholds] = useState<ScoreThreshold[]>([])
  const [newCriterion, setNewCriterion] = useState({ name: '', description: '', weight_percent: '', active: true })
  const [newThreshold, setNewThreshold] = useState({ outcome_label: '', minimum_score: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [message, setMessage] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      const workspace = await getRubricWorkspace()
      setVersions(workspace.versions)
      setActive(workspace.active)
      setDraft(workspace.draft)
      setCriteria(workspace.criteria)
      setThresholds(workspace.thresholds)
    } catch (cause) {
      setVersions([])
      setActive(null)
      setDraft(null)
      setCriteria([])
      setThresholds([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(successMessage)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The rubric change could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  async function createDraft() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await startRubricDraft()
      setMessage(active ? `A copy of version ${active.version_number} is ready to edit.` : 'Rubric version 1 is ready to configure.')
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A rubric draft could not be started.')
    } finally {
      setBusy(false)
    }
  }

  async function createCriterion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const weight = Number(newCriterion.weight_percent)
    if (!newCriterion.name.trim() || !Number.isFinite(weight) || weight <= 0 || weight > 100) {
      setError('Enter a criterion name and a weight between 0 and 100%.')
      return
    }
    await runAction(async () => {
      await addCriterion(draft.id, { ...newCriterion, name: newCriterion.name.trim(), weight_percent: weight })
      setNewCriterion({ name: '', description: '', weight_percent: '', active: true })
    }, 'Criterion added to the draft.')
  }

  async function createThreshold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const minimum = Number(newThreshold.minimum_score)
    if (!newThreshold.outcome_label.trim() || !Number.isFinite(minimum) || minimum < 0 || minimum > 10) {
      setError('Enter an outcome label and a minimum score from 0 to 10.')
      return
    }
    await runAction(async () => {
      await addThreshold(draft.id, { outcome_label: newThreshold.outcome_label.trim(), minimum_score: minimum })
      setNewThreshold({ outcome_label: '', minimum_score: '' })
    }, 'Outcome threshold added to the draft.')
  }

  const version = draft ?? active
  const activeWeight = criteria.filter((criterion) => criterion.active).reduce((sum, criterion) => sum + Number(criterion.weight_percent), 0)

  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile?.display_name || profile?.email || 'Business Owner'} onSignOut={signOut} />
    <section className="rubric-page">
      <Link className="back-link" to="/owner">← Business Owner workspace</Link>
      <div className="rubric-heading">
        <div><p className="eyebrow"><span>02</span> Business Owner · scoring configuration</p><h1 className="workspace-title">Make the<br /><em>criteria clear.</em></h1></div>
        {version && <span className={`rubric-state state-${version.status}`}>VERSION {version.version_number} · {version.status.toUpperCase()}</span>}
      </div>
      <p className="rubric-intro">Score each active criterion from 0 to 10. The weighted average stays on a 0–10 scale. Active weights must total 100%. Outcome labels and minimum scores are configured here.</p>

      {!loading && !loadFailed && !active && !draft && <div className="rubric-notice"><strong>No active scoring rubric.</strong><span>Configure and activate a rubric before customers can submit a paid assessment.</span></div>}
      {!loadFailed && versions.length > 1 && <p className="rubric-history">Saved versions: {versions.map((item) => `v${item.version_number} ${item.status}`).join(' · ')}</p>}
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      {loading ? <p className="dashboard-state">Loading rubric…</p> : loadFailed ? <LoadError message="Scoring configuration could not be loaded." onRetry={() => void refresh()} /> : !draft ? (
        <>
          {active && <div className="active-rubric-summary">
            <div className="rubric-section-heading"><div><span>01</span><h2>Active criteria</h2></div><strong className="weight-total is-valid">ACTIVE WEIGHTS · {activeWeight.toFixed(2)}%</strong></div>
            {criteria.map((criterion) => <div className="active-rubric-row" key={criterion.id}><strong>{criterion.name}</strong><span>{criterion.active ? 'Active' : 'Inactive'} · {criterion.weight_percent}%</span><small>{criterion.description}</small></div>)}
            <div className="rubric-section-heading threshold-section-heading"><div><span>02</span><h2>Outcome thresholds</h2></div></div>
            {thresholds.map((threshold) => <div className="active-rubric-row" key={threshold.id}><strong>{threshold.outcome_label}</strong><span>From {Number(threshold.minimum_score).toFixed(2)} / 10</span></div>)}
          </div>}
          <button className="primary-button rubric-create-button" onClick={() => void createDraft()} disabled={busy}>{busy ? 'Preparing…' : active ? 'Create next rubric version' : 'Configure first rubric'}<span aria-hidden="true">↗</span></button>
        </>
      ) : <>
        <div className="rubric-section-heading"><div><span>01</span><h2>Scoring criteria</h2></div><strong className={Math.abs(activeWeight - 100) < 0.005 ? 'weight-total is-valid' : 'weight-total'}>ACTIVE WEIGHTS · {activeWeight.toFixed(2)}%</strong></div>
        <div className="criterion-list">
          {criteria.map((criterion) => <CriterionRow key={criterion.id} criterion={criterion} busy={busy} onSave={(value) => runAction(async () => { await updateCriterion(criterion.id, value) }, 'Criterion saved.')} onRemove={() => runAction(async () => { await removeCriterion(criterion.id) }, 'Criterion removed.')} />)}
          {criteria.length === 0 && <p className="dashboard-state">No criteria yet. Add the criteria assessors will score.</p>}
        </div>
        <form className="rubric-add-form" onSubmit={(event) => void createCriterion(event)}>
          <label>Criterion name<input value={newCriterion.name} onChange={(event) => setNewCriterion({ ...newCriterion, name: event.target.value })} placeholder="e.g. Education relevance" required /></label>
          <label>Description<input value={newCriterion.description} onChange={(event) => setNewCriterion({ ...newCriterion, description: event.target.value })} placeholder="Evidence the assessor should consider" /></label>
          <label>Weight %<input type="number" min="0.01" max="100" step="0.01" value={newCriterion.weight_percent} onChange={(event) => setNewCriterion({ ...newCriterion, weight_percent: event.target.value })} required /></label>
          <button className="secondary-button" disabled={busy}>Add criterion +</button>
        </form>

        <div className="rubric-section-heading threshold-section-heading"><div><span>02</span><h2>Outcome thresholds</h2></div><span className="rubric-helper">Set the minimum score for each outcome; the first threshold must start at 0.</span></div>
        <div className="threshold-list">
          {thresholds.map((threshold) => <ThresholdRow key={threshold.id} threshold={threshold} busy={busy} onSave={(value) => runAction(async () => { await updateThreshold(threshold.id, value) }, 'Threshold saved.')} onRemove={() => runAction(async () => { await removeThreshold(threshold.id) }, 'Threshold removed.')} />)}
          {thresholds.length === 0 && <p className="dashboard-state">No outcome thresholds yet.</p>}
        </div>
        <form className="rubric-add-form threshold-add-form" onSubmit={(event) => void createThreshold(event)}>
          <label>Outcome label<input value={newThreshold.outcome_label} onChange={(event) => setNewThreshold({ ...newThreshold, outcome_label: event.target.value })} placeholder="Outcome name" required /></label>
          <label>Minimum score (0–10)<input type="number" min="0" max="10" step="0.01" value={newThreshold.minimum_score} onChange={(event) => setNewThreshold({ ...newThreshold, minimum_score: event.target.value })} required /></label>
          <button className="secondary-button" disabled={busy}>Add threshold +</button>
        </form>
        <div className="rubric-activate-row">
          <p>Activation requires at least one active criterion, active weights totaling exactly 100%, and a threshold beginning at 0.</p>
          <button className="primary-button" onClick={() => void runAction(async () => { await activateRubric(draft.id) }, `Rubric version ${draft.version_number} activated.`)} disabled={busy}>Activate rubric <span aria-hidden="true">↗</span></button>
        </div>
      </>}
    </section>
  </main>
}

function CriterionRow({ criterion, busy, onSave, onRemove }: {
  criterion: ScoringCriterion
  busy: boolean
  onSave: (value: Pick<ScoringCriterion, 'name' | 'description' | 'weight_percent' | 'active'>) => Promise<void>
  onRemove: () => Promise<void>
}) {
  const [value, setValue] = useState({ name: criterion.name, description: criterion.description, weight_percent: String(criterion.weight_percent), active: criterion.active })
  return <div className="criterion-row">
    <label>Criterion<input value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} /></label>
    <label>Description<input value={value.description} onChange={(event) => setValue({ ...value, description: event.target.value })} /></label>
    <label>Weight %<input type="number" min="0.01" max="100" step="0.01" value={value.weight_percent} onChange={(event) => setValue({ ...value, weight_percent: event.target.value })} /></label>
    <label className="criterion-active"><input type="checkbox" checked={value.active} onChange={(event) => setValue({ ...value, active: event.target.checked })} /> Active</label>
    <button type="button" className="document-action" onClick={() => void onSave({ ...value, weight_percent: Number(value.weight_percent) })} disabled={busy}>Save</button>
    <button type="button" className="document-action remove-action" onClick={() => void onRemove()} disabled={busy}>Remove</button>
  </div>
}

function ThresholdRow({ threshold, busy, onSave, onRemove }: {
  threshold: ScoreThreshold
  busy: boolean
  onSave: (value: Pick<ScoreThreshold, 'outcome_label' | 'minimum_score'>) => Promise<void>
  onRemove: () => Promise<void>
}) {
  const [value, setValue] = useState({ outcome_label: threshold.outcome_label, minimum_score: String(threshold.minimum_score) })
  return <div className="criterion-row threshold-row">
    <label>Outcome label<input value={value.outcome_label} onChange={(event) => setValue({ ...value, outcome_label: event.target.value })} /></label>
    <label>Minimum score<input type="number" min="0" max="10" step="0.01" value={value.minimum_score} onChange={(event) => setValue({ ...value, minimum_score: event.target.value })} /></label>
    <span className="threshold-range">≥ {Number(value.minimum_score).toFixed(2)} / 10</span>
    <button type="button" className="document-action" onClick={() => void onSave({ ...value, minimum_score: Number(value.minimum_score) })} disabled={busy}>Save</button>
    <button type="button" className="document-action remove-action" onClick={() => void onRemove()} disabled={busy}>Remove</button>
  </div>
}
