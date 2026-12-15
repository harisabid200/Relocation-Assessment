import { useEffect, useMemo, useState } from 'react'
import type { ApplicationProfile } from './applicationTypes'
import { LoadError } from '../ui/LoadError'
import {
  deleteApplicationDocument,
  getDocumentUrl,
  listApplicationDocuments,
  uploadApplicationDocument,
  type ApplicationDocument,
  type EvidenceType,
} from './documentApi'

const typeNames: Record<EvidenceType, string> = {
  identity: 'Identity evidence',
  education: 'Education & credentials',
  work: 'Work experience',
  language: 'Language evidence',
  funds: 'Funds & budget',
  family: 'Family & dependants',
}

export function ApplicationDocumentsPanel({ applicationId, userId, profile, editable }: {
  applicationId: string
  userId: string
  profile: ApplicationProfile
  editable: boolean
}) {
  const [documents, setDocuments] = useState<ApplicationDocument[]>([])
  const [category, setCategory] = useState<EvidenceType>('identity')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  const checklist = useMemo(() => {
    const types: EvidenceType[] = ['identity']
    const known = (value: string) => Boolean(value && value !== 'Unknown')
    if (known(profile.education.highestLevel) || profile.education.fieldOfStudy || profile.education.qualificationCountry) types.push('education')
    if (profile.work.occupation || known(profile.work.experienceRange)) types.push('work')
    if (profile.languages.trim()) types.push('language')
    if (profile.finances.budgetAmount) types.push('funds')
    const hasDependants = known(profile.family.dependants) && profile.family.dependants !== '0'
    const hasFamily = known(profile.family.familyStatus) && profile.family.familyStatus !== 'Single'
    if (hasDependants || hasFamily || profile.family.accompanyingFamily === 'Yes') types.push('family')
    return types
  }, [profile])

  async function refresh() {
    setLoading(true)
    setLoadFailed(false)
    try {
      setDocuments(await listApplicationDocuments(applicationId))
    } catch (cause) {
      setDocuments([])
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [applicationId])
  useEffect(() => {
    if (!checklist.includes(category)) setCategory(checklist[0])
  }, [checklist, category])

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      for (const file of Array.from(files)) {
        await uploadApplicationDocument(applicationId, userId, category, file)
      }
      setMessage(`${files.length} file${files.length === 1 ? '' : 's'} uploaded. Files are stored privately and have not been malware scanned.`)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be uploaded.')
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function openDocument(document: ApplicationDocument) {
    setError('')
    try {
      const url = await getDocumentUrl(document.storage_path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be opened.')
    }
  }

  async function removeDocument(document: ApplicationDocument) {
    setError('')
    try {
      await deleteApplicationDocument(document)
      setDocuments((current) => current.filter((item) => item.id !== document.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be removed.')
    }
  }

  return <section className="documents-panel">
    <div className="form-section-label"><span>05 / SUPPORTING EVIDENCE</span><span>Only upload evidence relevant to this application.</span></div>
    <p className="documents-intro">Suggested evidence categories are based on the details in your profile. An assessor may request other information later. Files are private, limited to PDF/JPG/PNG and 10 MB each. Uploads are marked unscanned; AI document analysis stays unavailable until a scanner is configured.</p>
    {error && <p className="form-message is-error" role="alert">{error}</p>}
    {message && <p className="form-message" role="status">{message}</p>}
    {loading ? <p className="dashboard-state" role="status">Loading evidence…</p> : loadFailed ? <LoadError message="Evidence could not be loaded. Uploads are paused until the current files can be checked." onRetry={() => void refresh()} /> : <>
    <div className="evidence-checklist">
      {checklist.map((type) => <div className="evidence-check-row" key={type}>
        <span>{typeNames[type]}</span>
        <span>{documents.filter((document) => document.document_type === type).length ? `${documents.filter((document) => document.document_type === type).length} uploaded` : 'Suggested'}</span>
      </div>)}
    </div>
    {editable && <div className="upload-controls">
      <label className="profile-field">Evidence category
        <select value={category} onChange={(event) => setCategory(event.target.value as EvidenceType)}>{checklist.map((type) => <option key={type} value={type}>{typeNames[type]}</option>)}</select>
      </label>
      <label className={busy ? 'upload-drop is-busy' : 'upload-drop'}>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple disabled={busy || loading || loadFailed} onChange={(event) => { void upload(event.target.files); event.target.value = '' }} />
        <span className="upload-icon" aria-hidden="true">↑</span>
        <strong>{busy ? 'Uploading evidence…' : 'Choose relevant files'}</strong>
        <small>PDF, JPG, or PNG · up to 10 MB each</small>
      </label>
    </div>}
    <div className="uploaded-documents">
      <div className="application-list-heading"><span>UPLOADED FILES</span><span>{String(documents.length).padStart(2, '0')} TOTAL</span></div>
      {documents.length === 0 ? <p className="dashboard-state">No evidence uploaded yet.</p> : documents.map((document) => <div className="document-row" key={document.id}>
        <span className="document-file-icon" aria-hidden="true">{document.content_type === 'application/pdf' ? 'PDF' : 'IMG'}</span>
        <div className="document-name"><strong>{document.original_file_name}</strong><small>{typeNames[document.document_type]} · {formatSize(document.size_bytes)} · Not scanned</small></div>
        <button className="document-action" type="button" onClick={() => void openDocument(document)}>Open</button>
        {editable && <button className="document-action remove-action" type="button" onClick={() => void removeDocument(document)}>Remove</button>}
      </div>)}
    </div>
    </>}
  </section>
}

function formatSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
