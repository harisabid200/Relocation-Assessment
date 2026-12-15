import { supabase } from '../lib/supabase'

export type EvidenceType = 'identity' | 'education' | 'work' | 'language' | 'funds' | 'family'
export type ApplicationDocument = {
  id: string
  application_id: string
  document_type: EvidenceType
  storage_path: string
  original_file_name: string
  content_type: string
  size_bytes: number
  scan_status: 'not_scanned' | 'clean' | 'blocked'
  uploaded_at: string
}

const acceptedFiles: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
}
const maxFileBytes = 10 * 1024 * 1024
const bucket = 'application-evidence'

export async function listApplicationDocuments(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('documents')
    .select('id,application_id,document_type,storage_path,original_file_name,content_type,size_bytes,scan_status,uploaded_at')
    .eq('application_id', applicationId)
    .order('uploaded_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ApplicationDocument[]
}

export async function uploadApplicationDocument(applicationId: string, userId: string, type: EvidenceType, file: File) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (file.size === 0 || file.size > maxFileBytes) throw new Error(`${file.name} must be 10 MB or smaller.`)
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const expectedType = acceptedFiles[extension]
  if (!expectedType || (file.type && file.type !== expectedType)) {
    throw new Error(`${file.name} is not a supported PDF, JPG, JPEG, or PNG file.`)
  }
  if (file.name.length > 255) throw new Error('The file name must be 255 characters or fewer.')

  const contentType = expectedType
  const documentId = crypto.randomUUID()
  const storagePath = `${userId}/${applicationId}/${documentId}.${extension}`
  const { error: uploadError } = await supabase.storage.from(bucket).upload(storagePath, file, {
    contentType,
    upsert: false,
  })
  if (uploadError) throw uploadError

  const { data, error: metadataError } = await supabase.from('documents').insert({
    application_id: applicationId,
    document_type: type,
    storage_path: storagePath,
    original_file_name: file.name,
    content_type: contentType,
    size_bytes: file.size,
  }).select('id,application_id,document_type,storage_path,original_file_name,content_type,size_bytes,scan_status,uploaded_at').single()

  if (metadataError) {
    await supabase.storage.from(bucket).remove([storagePath])
    throw metadataError
  }
  return data as ApplicationDocument
}

export async function getDocumentUrl(storagePath: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(storagePath, 300)
  if (error) throw error
  return data.signedUrl
}

export async function deleteApplicationDocument(document: ApplicationDocument) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error: storageError } = await supabase.storage.from(bucket).remove([document.storage_path])
  if (storageError) throw storageError
  const { error: metadataError } = await supabase.from('documents').delete().eq('id', document.id)
  if (metadataError) throw metadataError
}
