import { supabase } from '../lib/supabase'
import type { CustomerApplication } from './applicationTypes'
import { emptyApplicationProfile, normalizeApplicationProfile } from './applicationTypes'

export async function listCustomerApplications(customerId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('applications')
    .select('id,status,profile,created_at,updated_at')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((application) => ({
    ...application,
    profile: normalizeApplicationProfile(application.profile),
  })) as CustomerApplication[]
}

export async function createCustomerApplication(customerId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('applications')
    .insert({ customer_id: customerId, profile: emptyApplicationProfile })
    .select('id,status,profile,created_at,updated_at')
    .single()
  if (error) throw error
  return {
    ...data,
    profile: normalizeApplicationProfile(data.profile),
  } as CustomerApplication
}

export async function getCustomerApplication(applicationId: string, customerId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('applications')
    .select('id,status,profile,created_at,updated_at')
    .eq('id', applicationId)
    .eq('customer_id', customerId)
    .single()
  if (error) throw error
  return {
    ...data,
    profile: normalizeApplicationProfile(data.profile),
  } as CustomerApplication
}

export async function saveCustomerApplicationProfile(applicationId: string, profile: CustomerApplication['profile']) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('applications')
    .update({ profile })
    .eq('id', applicationId)
    .select('id,status,profile,created_at,updated_at')
    .single()
  if (error) throw error
  return {
    ...data,
    profile: normalizeApplicationProfile(data.profile),
  } as CustomerApplication
}
