import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { emptyApplicationProfile } from '../applications/applicationTypes'

const reviewMocks = vi.hoisted(() => ({
  listReviewerCases: vi.fn(),
  claimApplication: vi.fn(),
  getReviewerCase: vi.fn(),
  saveManualAssessment: vi.fn(),
  releaseManualAssessment: vi.fn(),
  requestApplicationInformation: vi.fn(),
}))

vi.mock('./reviewApi', () => reviewMocks)
vi.mock('../applications/documentApi', () => ({
  listApplicationDocuments: vi.fn().mockResolvedValue([]),
  getDocumentUrl: vi.fn(),
  uploadApplicationDocument: vi.fn(),
  deleteApplicationDocument: vi.fn(),
}))
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'rev-1', email: 'rev@example.com', display_name: 'Assessor', role: 'reviewer' },
    signOut: vi.fn(),
  }),
}))

import { ReviewerWorkspace } from './ReviewerWorkspace'

describe('ReviewerWorkspace', () => {
  it('validates scores, distinct countries, optional HTTPS source links, and override reason before saving', async () => {
    reviewMocks.getReviewerCase.mockResolvedValue({
      application: {
        id: 'app-1',
        customer_id: 'cust-1',
        status: 'in_review',
        profile: emptyApplicationProfile,
        rubric_version_id: 'rub-1',
        created_at: '2026-12-15T00:00:00Z',
      },
      customer: { display_name: 'Sample Applicant', email: 'sample@example.com' },
      rubricVersionNumber: 1,
      criteria: [
        { id: 'c1', rubric_version_id: 'rub-1', name: 'Education', description: 'Degree', weight_percent: 100, active: true },
      ],
      thresholds: [{ id: 't1', rubric_version_id: 'rub-1', outcome_label: 'Fit', minimum_score: 0 }],
      assessment: null,
      messages: [],
    })
    reviewMocks.saveManualAssessment.mockResolvedValue(undefined)

    render(
      <MemoryRouter initialEntries={['/reviewer/applications/app-1']}>
        <Routes>
          <Route path="/reviewer/applications/:applicationId" element={<ReviewerWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )

    const scoreInput = await screen.findByRole('spinbutton', { name: /education/i })
    fireEvent.change(scoreInput, { target: { value: '8' } })

    const countryInputs = screen.getAllByLabelText(/^country$/i)
    const pathwayInputs = screen.getAllByLabelText(/^pathway name$/i)
    const rationaleInputs = screen.getAllByLabelText(/^why it may fit$/i)
    const sourceInputs = screen.getAllByLabelText(/official source url/i)
    const dateInputs = screen.getAllByLabelText(/^source checked on$/i)

    // Duplicate countries -> rejected client-side before RPC
    countryInputs.forEach((el) => fireEvent.change(el, { target: { value: 'Canada' } }))
    pathwayInputs.forEach((el, idx) => fireEvent.change(el, { target: { value: `Pathway ${idx + 1}` } }))
    rationaleInputs.forEach((el) => fireEvent.change(el, { target: { value: 'Strong profile alignment.' } }))
    dateInputs.forEach((el) => fireEvent.change(el, { target: { value: '2026-12-15' } }))

    fireEvent.click(screen.getByRole('button', { name: /save assessment draft/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/distinct countries/i)
    expect(reviewMocks.saveManualAssessment).not.toHaveBeenCalled()

    // Non-HTTPS source URL -> rejected
    fireEvent.change(countryInputs[0], { target: { value: 'Canada' } })
    fireEvent.change(countryInputs[1], { target: { value: 'Germany' } })
    fireEvent.change(countryInputs[2], { target: { value: 'Australia' } })
    fireEvent.change(sourceInputs[0], { target: { value: 'http://insecure.example' } })

    fireEvent.click(screen.getByRole('button', { name: /save assessment draft/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/must use HTTPS/i)
    expect(reviewMocks.saveManualAssessment).not.toHaveBeenCalled()

    // Valid with optional empty source_url (migration 0007) + override with missing reason -> rejected
    fireEvent.change(sourceInputs[0], { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/override final score/i), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: /save assessment draft/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/override needs a score from 0 to 10 and a reason/i)

    // Provide override reason -> saves via RPC
    fireEvent.change(screen.getByLabelText(/override reason/i), { target: { value: 'Verified additional credentials' } })
    fireEvent.click(screen.getByRole('button', { name: /save assessment draft/i }))

    await waitFor(() => {
      expect(reviewMocks.saveManualAssessment).toHaveBeenCalledWith(
        expect.objectContaining({
          applicationId: 'app-1',
          overrideScore: 9,
          overrideReason: 'Verified additional credentials',
        }),
      )
    })
  })
})
