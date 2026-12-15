import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

const paymentMocks = vi.hoisted(() => ({
  getApplicationPayment: vi.fn(),
  simulateAssessmentPayment: vi.fn(),
}))

vi.mock('./paymentApi', () => paymentMocks)

import { PaymentPanel } from './PaymentPanel'

describe('PaymentPanel', () => {
  it('blocks payment button when payment status check fails and retries', async () => {
    paymentMocks.getApplicationPayment.mockRejectedValueOnce(new Error('timeout'))
    render(
      <MemoryRouter>
        <PaymentPanel applicationId="app-1" status="draft" onPaid={vi.fn()} />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/payment status could not be checked/i)
    expect(screen.queryByRole('button', { name: /confirm simulated payment/i })).not.toBeInTheDocument()

    paymentMocks.getApplicationPayment.mockResolvedValueOnce(null)
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('button', { name: /confirm simulated payment · pkr 5,000/i })).toBeInTheDocument()
  })

  it('shows clear rubric error when no active rubric exists and records simulated payment when ready', async () => {
    paymentMocks.getApplicationPayment.mockResolvedValue(null)
    paymentMocks.simulateAssessmentPayment.mockRejectedValueOnce(
      new Error('The assessment rubric is not configured yet.'),
    )
    const onPaid = vi.fn()

    render(
      <MemoryRouter>
        <PaymentPanel applicationId="app-1" status="draft" onPaid={onPaid} />
      </MemoryRouter>,
    )

    const payButton = await screen.findByRole('button', { name: /confirm simulated payment · pkr 5,000/i })
    fireEvent.click(payButton)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/rubric is not active yet/i)
    })
    expect(onPaid).not.toHaveBeenCalled()

    const recorded = {
      id: 'pay-1',
      application_id: 'app-1',
      amount_pkr: 5000,
      currency: 'PKR' as const,
      status: 'simulated_paid' as const,
      is_simulation: true as const,
      actor_id: 'cust-1',
      paid_at: '2026-12-15T12:00:00Z',
    }
    paymentMocks.simulateAssessmentPayment.mockResolvedValueOnce(recorded)
    fireEvent.click(await screen.findByRole('button', { name: /confirm simulated payment · pkr 5,000/i }))

    expect(await screen.findByText(/SIMULATED PAYMENT RECORDED/i)).toBeInTheDocument()
    expect(onPaid).toHaveBeenCalledWith(recorded)
  })
})
