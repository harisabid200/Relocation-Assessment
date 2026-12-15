import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { ApplicationStatus } from './applicationTypes'
import { getApplicationPayment, simulateAssessmentPayment, type PaymentSimulation } from './paymentApi'
import { LoadError } from '../ui/LoadError'

export function PaymentPanel({ applicationId, status, onPaid }: {
  applicationId: string
  status: ApplicationStatus
  onPaid: (payment: PaymentSimulation) => void
}) {
  const [payment, setPayment] = useState<PaymentSimulation | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadFailed(false)
    setError('')
    void getApplicationPayment(applicationId).then((record) => {
      if (active) setPayment(record)
    }).catch(() => {
      if (active) {
        setPayment(null)
        setLoadFailed(true)
      }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applicationId, retryCount])

  async function pay() {
    setBusy(true)
    setError('')
    try {
      const recorded = await simulateAssessmentPayment(applicationId)
      setPayment(recorded)
      onPaid(recorded)
    } catch (cause) {
      setLoadFailed(true)
      const paymentError = cause instanceof Error ? cause.message.toLowerCase() : ''
      setError(paymentError.includes('rubric is not configured')
        ? 'The assessment rubric is not active yet. Ask the Business Owner to configure and activate it before trying payment again. No payment was recorded.'
        : 'Payment could not be confirmed. Check the current status before trying again.')
      try {
        setPayment(await getApplicationPayment(applicationId))
        setLoadFailed(false)
      } catch {
        setPayment(null)
      }
    } finally {
      setBusy(false)
    }
  }

  return <section className="payment-panel" aria-labelledby="payment-heading">
    <div className="payment-panel-copy">
      <p className="eyebrow"><span>06</span> Demo payment simulation</p>
      <h2 id="payment-heading">Assessment fee<br /><em>PKR 5,000</em></h2>
      <p>This records a simulated payment and submits your application for assessment. No payment provider is contacted.</p>
    </div>
    <div className="payment-panel-action">
      {loading ? <span className="dashboard-state" role="status">Loading payment status…</span> : loadFailed ? <LoadError message="Payment status could not be checked. No payment action is available until it can be confirmed." onRetry={() => setRetryCount((count) => count + 1)} /> : payment ? (
        <div className="payment-confirmation" role="status"><span className="payment-check">✓</span><strong>SIMULATED PAYMENT RECORDED</strong><span>PKR {payment.amount_pkr.toLocaleString()} · {new Date(payment.paid_at).toLocaleDateString()}</span><Link to="/customer">View applications ↗</Link></div>
      ) : status === 'draft' ? (
        <button type="button" className="primary-button payment-button" onClick={() => void pay()} disabled={busy}>{busy ? 'Recording…' : 'Confirm simulated payment · PKR 5,000'}<span aria-hidden="true">↗</span></button>
      ) : <p className="payment-confirmation">Payment is unavailable for this application status.</p>}
      {error && <p className="form-message is-error" role="alert">{error}</p>}
    </div>
  </section>
}
