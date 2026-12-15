import { supabase } from '../lib/supabase'

export type PaymentSimulation = {
  id: string
  application_id: string
  amount_pkr: number
  currency: 'PKR'
  status: 'simulated_paid'
  is_simulation: true
  actor_id: string
  paid_at: string
}

export async function getApplicationPayment(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('payment_simulations')
    .select('id,application_id,amount_pkr,currency,status,is_simulation,actor_id,paid_at')
    .eq('application_id', applicationId)
    .maybeSingle()
  if (error) throw error
  return data as PaymentSimulation | null
}

export async function simulateAssessmentPayment(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.rpc('simulate_assessment_payment', {
    target_application_id: applicationId,
  })
  if (error) throw error
  return data as PaymentSimulation
}
