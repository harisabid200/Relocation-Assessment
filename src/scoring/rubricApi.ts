import { supabase } from '../lib/supabase'

export type RubricVersion = {
  id: string
  version_number: number
  status: 'draft' | 'active' | 'archived'
  created_at: string
  activated_at: string | null
}

export type ScoringCriterion = {
  id: string
  rubric_version_id: string
  name: string
  description: string
  weight_percent: number
  active: boolean
}

export type ScoreThreshold = {
  id: string
  rubric_version_id: string
  outcome_label: string
  minimum_score: number
}

export async function getRubricWorkspace() {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: versions, error: versionsError } = await supabase
    .from('rubric_versions')
    .select('id,version_number,status,created_at,activated_at')
    .order('version_number', { ascending: false })
  if (versionsError) throw versionsError
  const versionRows = (versions ?? []) as RubricVersion[]
  const active = versionRows.find((version) => version.status === 'active') ?? null
  const draft = versionRows.find((version) => version.status === 'draft') ?? null
  const editableVersion = draft ?? active
  if (!editableVersion) return { versions: versionRows, active, draft, criteria: [], thresholds: [] }

  const [criteriaResult, thresholdResult] = await Promise.all([
    supabase.from('scoring_criteria').select('id,rubric_version_id,name,description,weight_percent,active').eq('rubric_version_id', editableVersion.id).order('created_at'),
    supabase.from('score_thresholds').select('id,rubric_version_id,outcome_label,minimum_score').eq('rubric_version_id', editableVersion.id).order('minimum_score'),
  ])
  if (criteriaResult.error) throw criteriaResult.error
  if (thresholdResult.error) throw thresholdResult.error
  return {
    versions: versionRows,
    active,
    draft,
    criteria: (criteriaResult.data ?? []) as ScoringCriterion[],
    thresholds: (thresholdResult.data ?? []) as ScoreThreshold[],
  }
}

export async function startRubricDraft() {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.rpc('create_rubric_draft')
  if (error) throw error
  return data as string
}

export async function addCriterion(versionId: string, value: Pick<ScoringCriterion, 'name' | 'description' | 'weight_percent' | 'active'>) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('scoring_criteria')
    .insert({ rubric_version_id: versionId, ...value })
    .select('id,rubric_version_id,name,description,weight_percent,active').single()
  if (error) throw error
  return data as ScoringCriterion
}

export async function updateCriterion(id: string, value: Pick<ScoringCriterion, 'name' | 'description' | 'weight_percent' | 'active'>) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('scoring_criteria')
    .update(value).eq('id', id)
    .select('id,rubric_version_id,name,description,weight_percent,active').single()
  if (error) throw error
  return data as ScoringCriterion
}

export async function removeCriterion(id: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('scoring_criteria').delete().eq('id', id)
  if (error) throw error
}

export async function addThreshold(versionId: string, value: Pick<ScoreThreshold, 'outcome_label' | 'minimum_score'>) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('score_thresholds')
    .insert({ rubric_version_id: versionId, ...value })
    .select('id,rubric_version_id,outcome_label,minimum_score').single()
  if (error) throw error
  return data as ScoreThreshold
}

export async function updateThreshold(id: string, value: Pick<ScoreThreshold, 'outcome_label' | 'minimum_score'>) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('score_thresholds')
    .update(value).eq('id', id)
    .select('id,rubric_version_id,outcome_label,minimum_score').single()
  if (error) throw error
  return data as ScoreThreshold
}

export async function removeThreshold(id: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('score_thresholds').delete().eq('id', id)
  if (error) throw error
}

export async function activateRubric(versionId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('activate_rubric', { target_version_id: versionId })
  if (error) throw error
}
