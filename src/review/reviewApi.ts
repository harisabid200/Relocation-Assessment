import { supabase } from '../lib/supabase'
import { emptyApplicationProfile, normalizeApplicationProfile, type ApplicationProfile, type ApplicationStatus } from '../applications/applicationTypes'
import type { ScoringCriterion, ScoreThreshold } from '../scoring/rubricApi'

export type ReviewApplication = {
  id: string
  customer_id: string
  status: ApplicationStatus
  profile: ApplicationProfile
  rubric_version_id: string | null
  created_at: string
}

export type ReviewerAccount = {
  id: string
  display_name: string
  email: string
}

export type ApplicationMessage = {
  id: string
  application_id: string
  reviewer_id: string
  message_type: 'information_request'
  message: string
  created_at: string
}

export type CriterionScore = { criterion_id: string; score: number }
export type PathwayRecommendation = {
  rank: number
  country: string
  pathway: string
  rationale: string
  source_url: string
  source_checked_at: string
}

export type Assessment = {
  id: string
  application_id: string
  reviewer_id: string
  rubric_version_id: string
  status: 'draft' | 'released'
  criterion_scores: CriterionScore[]
  recommendations: PathwayRecommendation[]
  computed_score: number | null
  final_score: number | null
  outcome_label: string | null
  overall_notes: string
  override_reason: string | null
  released_at: string | null
}

export type ReviewerCase = {
  application: ReviewApplication
  customer: { display_name: string; email: string }
  rubricVersionNumber: number
  criteria: ScoringCriterion[]
  thresholds: ScoreThreshold[]
  assessment: Assessment | null
  messages: ApplicationMessage[]
}

export async function listReviewerCases(reviewerId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [unclaimedResult, assignmentsResult] = await Promise.all([
    supabase.rpc('list_unclaimed_applications'),
    supabase.from('reviewer_assignments')
      .select('application_id,reviewer_id,created_at')
      .eq('reviewer_id', reviewerId)
      .eq('active', true),
  ])
  if (unclaimedResult.error) throw unclaimedResult.error
  if (assignmentsResult.error) throw assignmentsResult.error
  const assignmentRows = assignmentsResult.data ?? []
  const assignedIds = assignmentRows.map((assignment) => assignment.application_id)
  const assignedApplicationsResult = assignedIds.length ? await supabase.from('applications')
    .select('id,customer_id,status,profile,rubric_version_id,created_at')
    .in('id', assignedIds)
    .in('status', ['submitted', 'in_review', 'info_requested'])
    .order('created_at', { ascending: false }) : null
  if (assignedApplicationsResult?.error) throw assignedApplicationsResult.error
  const assignedCases = ((assignedApplicationsResult?.data ?? []) as unknown as Array<Omit<ReviewApplication, 'profile'> & { profile: unknown }>).map((application) => ({
    ...application,
    profile: normalizeApplicationProfile(application.profile),
    assignedToMe: true,
  }))
  const unclaimedRows = (unclaimedResult.data ?? []) as Array<{ application_id: string; created_at: string; current_country: string }>
  const unclaimedCases = unclaimedRows.map((application) => {
    const profile = { ...emptyApplicationProfile, personal: { ...emptyApplicationProfile.personal, currentCountry: application.current_country } }
    return {
      id: application.application_id,
      customer_id: '',
      status: 'submitted' as const,
      profile,
      rubric_version_id: null,
      created_at: application.created_at,
      assignedToMe: false,
    }
  })
  return [...unclaimedCases, ...assignedCases].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
}

export async function listOwnerAssignmentCases() {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [applicationsResult, assignmentsResult, reviewers] = await Promise.all([
    supabase.from('applications')
      .select('id,customer_id,status,profile,rubric_version_id,created_at')
      .in('status', ['submitted', 'in_review', 'info_requested'])
      .order('created_at', { ascending: false }),
    supabase.from('reviewer_assignments')
      .select('application_id,reviewer_id,active')
      .eq('active', true),
    listReviewers(),
  ])
  if (applicationsResult.error) throw applicationsResult.error
  if (assignmentsResult.error) throw assignmentsResult.error
  const assignedByApplication = new Map((assignmentsResult.data ?? []).map((assignment) => [assignment.application_id, assignment.reviewer_id]))
  const reviewerById = new Map(reviewers.map((reviewer) => [reviewer.id, reviewer]))
  const applications = (applicationsResult.data ?? []) as unknown as Array<Omit<ReviewApplication, 'profile'> & { profile: unknown }>
  return applications.map((application) => {
    const reviewerId = assignedByApplication.get(application.id) ?? null
    const reviewer = reviewerId ? reviewerById.get(reviewerId) : null
    return {
      ...application,
      profile: normalizeApplicationProfile(application.profile),
      assignedReviewerId: reviewerId,
      assignedReviewerName: reviewer?.display_name || reviewer?.email || '',
    }
  })
}

export async function listReviewers() {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.rpc('list_reviewers')
  if (error) throw error
  return (data ?? []) as ReviewerAccount[]
}

export async function getOwnerDashboardSummary() {
  if (!supabase) throw new Error('Supabase is not configured.')
  const [inProgressResult, completedResult, reviewersResult] = await Promise.all([
    supabase.from('applications').select('id', { count: 'exact', head: true }).in('status', ['submitted', 'in_review', 'info_requested']),
    supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'completed'),
    supabase.rpc('list_reviewers'),
  ])
  if (inProgressResult.error) throw inProgressResult.error
  if (completedResult.error) throw completedResult.error
  if (reviewersResult.error) throw reviewersResult.error
  return {
    inProgress: inProgressResult.count ?? 0,
    completed: completedResult.count ?? 0,
    reviewers: reviewersResult.data?.length ?? 0,
  }
}

export async function claimApplication(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('claim_application', { target_application_id: applicationId })
  if (error) throw error
}

export async function assignApplication(applicationId: string, reviewerId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('assign_application', {
    target_application_id: applicationId,
    target_reviewer_id: reviewerId,
  })
  if (error) throw error
}

export async function getReviewerCase(applicationId: string): Promise<ReviewerCase> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: applicationData, error: applicationError } = await supabase.from('applications')
    .select('id,customer_id,status,profile,rubric_version_id,created_at')
    .eq('id', applicationId)
    .single()
  if (applicationError) throw applicationError
  const rawApplication = applicationData as unknown as Omit<ReviewApplication, 'profile'> & { profile: unknown }
  const application: ReviewApplication = { ...rawApplication, profile: normalizeApplicationProfile(rawApplication.profile) }
  if (!application.rubric_version_id) throw new Error('This application has no pinned scoring rubric.')

  const [contactResult, criteriaResult, thresholdResult, assessmentResult, versionResult] = await Promise.all([
    supabase.rpc('get_application_customer_contact', { target_application_id: applicationId }),
    supabase.from('scoring_criteria')
      .select('id,rubric_version_id,name,description,weight_percent,active')
      .eq('rubric_version_id', application.rubric_version_id)
      .eq('active', true)
      .order('created_at'),
    supabase.from('score_thresholds')
      .select('id,rubric_version_id,outcome_label,minimum_score')
      .eq('rubric_version_id', application.rubric_version_id)
      .order('minimum_score'),
    supabase.from('assessments').select('*').eq('application_id', applicationId).maybeSingle(),
    supabase.from('rubric_versions').select('version_number').eq('id', application.rubric_version_id).single(),
  ])
  for (const result of [contactResult, criteriaResult, thresholdResult, assessmentResult, versionResult]) {
    if (result.error) throw result.error
  }
  const contact = contactResult.data?.[0] as { display_name: string; email: string } | undefined
  if (!contact) throw new Error('Applicant details could not be loaded.')
  if (!versionResult.data) throw new Error('The pinned rubric version could not be loaded.')
  const messages = await listApplicationMessages(applicationId)
  return {
    application,
    customer: contact,
    rubricVersionNumber: versionResult.data.version_number,
    criteria: (criteriaResult.data ?? []) as ScoringCriterion[],
    thresholds: (thresholdResult.data ?? []) as ScoreThreshold[],
    assessment: assessmentResult.data as Assessment | null,
    messages,
  }
}

export async function listApplicationMessages(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('application_messages')
    .select('id,application_id,reviewer_id,message_type,message,created_at')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ApplicationMessage[]
}

export async function getAssessmentReport(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('assessments')
    .select('id,application_id,reviewer_id,rubric_version_id,status,criterion_scores,recommendations,computed_score,final_score,outcome_label,overall_notes,override_reason,released_at')
    .eq('application_id', applicationId)
    .eq('status', 'released')
    .single()
  if (error) throw error
  return data as Assessment
}

export async function saveManualAssessment(input: {
  applicationId: string
  scores: CriterionScore[]
  recommendations: PathwayRecommendation[]
  notes: string
  overrideScore: number | null
  overrideReason: string | null
}) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('save_manual_assessment', {
    target_application_id: input.applicationId,
    criterion_score_values: input.scores,
    recommendation_values: input.recommendations,
    assessment_notes: input.notes,
    score_override: input.overrideScore,
    score_override_reason: input.overrideReason,
  })
  if (error) throw error
}

export async function releaseManualAssessment(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('release_manual_assessment', { target_application_id: applicationId })
  if (error) throw error
}

export async function requestApplicationInformation(applicationId: string, message: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('request_application_information', {
    target_application_id: applicationId,
    request_message: message,
  })
  if (error) throw error
}

export async function resubmitRequestedApplication(applicationId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('resubmit_requested_application', { target_application_id: applicationId })
  if (error) throw error
}

