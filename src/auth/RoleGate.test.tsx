import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

const mockUseAuth = vi.fn()
vi.mock('./AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}))

import { RequireAuth } from './RoleGate'

function renderWithRoutes(roles?: Array<'customer' | 'reviewer' | 'business_owner'>) {
  return render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/customer" element={<div>Customer Home</div>} />
        <Route path="/reviewer" element={<div>Reviewer Home</div>} />
        <Route path="/owner" element={<div>Owner Home</div>} />
        <Route element={<RequireAuth roles={roles} />}>
          <Route path="/protected" element={<div>Protected Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('RequireAuth', () => {
  it('redirects unauthenticated visitors to /login', () => {
    mockUseAuth.mockReturnValue({
      session: null,
      profile: null,
      loading: false,
      authLoadFailed: false,
      refreshProfile: vi.fn(),
    })
    renderWithRoutes(['customer'])
    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })

  it('redirects mismatched roles to their own role home', () => {
    mockUseAuth.mockReturnValue({
      session: { user: { id: 'u1' } },
      profile: { id: 'u1', email: 'c@example.com', display_name: 'Cust', role: 'customer' },
      loading: false,
      authLoadFailed: false,
      refreshProfile: vi.fn(),
    })
    renderWithRoutes(['business_owner'])
    expect(screen.getByText('Customer Home')).toBeInTheDocument()
  })

  it('shows retry error when auth profile fails to load', () => {
    mockUseAuth.mockReturnValue({
      session: null,
      profile: null,
      loading: false,
      authLoadFailed: true,
      refreshProfile: vi.fn(),
    })
    renderWithRoutes(['customer'])
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('renders protected content for an authorized role', () => {
    mockUseAuth.mockReturnValue({
      session: { user: { id: 'u2' } },
      profile: { id: 'u2', email: 'r@example.com', display_name: 'Rev', role: 'reviewer' },
      loading: false,
      authLoadFailed: false,
      refreshProfile: vi.fn(),
    })
    renderWithRoutes(['reviewer'])
    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })
})
