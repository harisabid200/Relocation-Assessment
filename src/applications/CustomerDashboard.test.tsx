import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { emptyApplicationProfile } from './applicationTypes'

const apiMocks = vi.hoisted(() => ({
  listCustomerApplications: vi.fn(),
  createCustomerApplication: vi.fn(),
}))

const mockProfile = vi.hoisted(() => ({
  id: 'cust-1',
  email: 'cust@example.com',
  display_name: 'Amina',
  role: 'customer' as const,
}))

vi.mock('./applicationApi', () => apiMocks)
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    profile: mockProfile,
    signOut: vi.fn(),
  }),
}))

import { CustomerDashboard } from './CustomerDashboard'

describe('CustomerDashboard', () => {
  it('shows error state, hides empty metrics, disables Start button on load failure, and retries cleanly', async () => {
    apiMocks.listCustomerApplications.mockRejectedValueOnce(new Error('network down'))

    render(
      <MemoryRouter>
        <CustomerDashboard />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i)
    expect(screen.queryByText(/No applications yet/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start an application/i })).toBeDisabled()

    apiMocks.listCustomerApplications.mockResolvedValueOnce([
      {
        id: 'app-1',
        status: 'draft',
        profile: emptyApplicationProfile,
        created_at: '2026-12-15T10:00:00Z',
        updated_at: '2026-12-15T10:00:00Z',
      },
      {
        id: 'app-2',
        status: 'completed',
        profile: emptyApplicationProfile,
        created_at: '2026-12-14T10:00:00Z',
        updated_at: '2026-12-14T10:00:00Z',
      },
    ])

    fireEvent.click(screen.getByRole('button', { name: /try again/i }))

    await waitFor(() => {
      expect(screen.getByText('Draft')).toBeInTheDocument()
      expect(screen.getByText('Report ready')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /start an application/i })).toBeEnabled()
  })
})

