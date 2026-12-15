import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

const rubricMocks = vi.hoisted(() => ({
  getRubricWorkspace: vi.fn(),
  startRubricDraft: vi.fn(),
  addCriterion: vi.fn(),
  updateCriterion: vi.fn(),
  removeCriterion: vi.fn(),
  addThreshold: vi.fn(),
  updateThreshold: vi.fn(),
  removeThreshold: vi.fn(),
  activateRubric: vi.fn(),
}))

vi.mock('./rubricApi', () => rubricMocks)
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'owner-1', email: 'owner@example.com', display_name: 'Owner', role: 'business_owner' },
    signOut: vi.fn(),
  }),
}))

import { RubricManagementPage } from './RubricManagementPage'

describe('RubricManagementPage', () => {
  it('shows LoadError on load failure and activates a valid draft on retry', async () => {
    rubricMocks.getRubricWorkspace.mockRejectedValueOnce(new Error('db unavailable'))

    render(
      <MemoryRouter>
        <RubricManagementPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/scoring configuration could not be loaded/i)

    rubricMocks.getRubricWorkspace.mockResolvedValue({
      versions: [{ id: 'v1', version_number: 1, status: 'draft', created_at: '2026-12-15T00:00:00Z', activated_at: null }],
      active: null,
      draft: { id: 'v1', version_number: 1, status: 'draft', created_at: '2026-12-15T00:00:00Z', activated_at: null },
      criteria: [{ id: 'c1', rubric_version_id: 'v1', name: 'Education', description: 'Degree', weight_percent: 100, active: true }],
      thresholds: [{ id: 't1', rubric_version_id: 'v1', outcome_label: 'Eligible', minimum_score: 0 }],
    })
    rubricMocks.activateRubric.mockResolvedValue(undefined)

    fireEvent.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText(/ACTIVE WEIGHTS · 100.00%/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /activate rubric/i }))

    await waitFor(() => {
      expect(rubricMocks.activateRubric).toHaveBeenCalledWith('v1')
    })
  })
})
