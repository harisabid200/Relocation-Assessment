import { beforeEach, describe, expect, it, vi } from 'vitest'

const storageMocks = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
}))

const dbMocks = vi.hoisted(() => ({
  insertSingle: vi.fn(),
  deleteEq: vi.fn(),
  selectOrder: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    storage: {
      from: () => ({
        upload: storageMocks.upload,
        remove: storageMocks.remove,
        createSignedUrl: storageMocks.createSignedUrl,
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: dbMocks.selectOrder,
        }),
      }),
      insert: () => ({
        select: () => ({
          single: dbMocks.insertSingle,
        }),
      }),
      delete: () => ({
        eq: dbMocks.deleteEq,
      }),
    }),
  },
}))

import { getDocumentUrl, uploadApplicationDocument } from './documentApi'

describe('documentApi validation and private storage', () => {
  beforeEach(() => {
    storageMocks.upload.mockResolvedValue({ error: null })
    storageMocks.remove.mockResolvedValue({ error: null })
    storageMocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://storage.example/signed?token=abc' },
      error: null,
    })
    dbMocks.insertSingle.mockResolvedValue({
      data: {
        id: 'doc-1',
        application_id: 'app-1',
        document_type: 'identity',
        storage_path: 'user-1/app-1/x.pdf',
        original_file_name: 'passport.pdf',
        content_type: 'application/pdf',
        size_bytes: 1024,
        scan_status: 'not_scanned',
        uploaded_at: '2026-12-15T00:00:00Z',
      },
      error: null,
    })
  })

  it('rejects empty, oversized (>10 MB), and unsupported files', async () => {
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' })
    await expect(uploadApplicationDocument('app-1', 'user-1', 'identity', empty)).rejects.toThrow(/10 MB or smaller/)

    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.pdf', { type: 'application/pdf' })
    await expect(uploadApplicationDocument('app-1', 'user-1', 'identity', oversized)).rejects.toThrow(/10 MB or smaller/)

    const unsupported = new File(['hello'], 'script.exe', { type: 'application/x-msdownload' })
    await expect(uploadApplicationDocument('app-1', 'user-1', 'identity', unsupported)).rejects.toThrow(/not a supported/)

    const mimeMismatch = new File(['hello'], 'fake.pdf', { type: 'text/plain' })
    await expect(uploadApplicationDocument('app-1', 'user-1', 'identity', mimeMismatch)).rejects.toThrow(/not a supported/)

    expect(storageMocks.upload).not.toHaveBeenCalled()
  })

  it('uploads supported files to user/application private path and cleans up storage if metadata insert fails', async () => {
    const pdf = new File(['%PDF-1.4 sample'], 'passport.pdf', { type: 'application/pdf' })
    const created = await uploadApplicationDocument('app-1', 'user-1', 'identity', pdf)
    expect(created.scan_status).toBe('not_scanned')
    expect(storageMocks.upload).toHaveBeenCalledTimes(1)
    const [uploadedPath] = storageMocks.upload.mock.calls[0]
    expect(uploadedPath).toMatch(/^user-1\/app-1\/[0-9a-f-]+\.pdf$/)

    dbMocks.insertSingle.mockResolvedValueOnce({ data: null, error: new Error('RLS denied') })
    await expect(uploadApplicationDocument('app-1', 'user-1', 'identity', pdf)).rejects.toThrow('RLS denied')
    expect(storageMocks.remove).toHaveBeenCalledTimes(1)
  })

  it('requests short-lived (300s) signed URLs', async () => {
    const url = await getDocumentUrl('user-1/app-1/file.pdf')
    expect(url).toBe('https://storage.example/signed?token=abc')
    expect(storageMocks.createSignedUrl).toHaveBeenCalledWith('user-1/app-1/file.pdf', 300)
  })
})
