export type ApplicationProfile = {
  personal: {
    ageRange: string
    citizenships: string
    currentCountry: string
  }
  education: {
    highestLevel: string
    fieldOfStudy: string
    qualificationCountry: string
    completionYear: string
  }
  work: {
    occupation: string
    experienceRange: string
    employmentStatus: string
  }
  languages: string
  family: {
    familyStatus: string
    dependants: string
    accompanyingFamily: string
  }
  finances: {
    budgetAmount: string
    budgetCurrency: string
    fundingPlan: string
  }
  preferences: {
    destinationCountries: string
    relocationTimeline: string
  }
}

export type ApplicationStatus = 'draft' | 'submitted' | 'in_review' | 'info_requested' | 'completed'

export type CustomerApplication = {
  id: string
  status: ApplicationStatus
  profile: ApplicationProfile
  created_at: string
  updated_at: string
}

export const emptyApplicationProfile: ApplicationProfile = {
  personal: { ageRange: '', citizenships: '', currentCountry: '' },
  education: { highestLevel: '', fieldOfStudy: '', qualificationCountry: '', completionYear: '' },
  work: { occupation: '', experienceRange: '', employmentStatus: '' },
  languages: '',
  family: { familyStatus: '', dependants: '', accompanyingFamily: '' },
  finances: { budgetAmount: '', budgetCurrency: '', fundingPlan: '' },
  preferences: { destinationCountries: '', relocationTimeline: '' },
}

export function normalizeApplicationProfile(value: unknown): ApplicationProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyApplicationProfile
  const source = value as Partial<ApplicationProfile>
  return {
    personal: { ...emptyApplicationProfile.personal, ...source.personal },
    education: { ...emptyApplicationProfile.education, ...source.education },
    work: { ...emptyApplicationProfile.work, ...source.work },
    languages: source.languages ?? '',
    family: { ...emptyApplicationProfile.family, ...source.family },
    finances: { ...emptyApplicationProfile.finances, ...source.finances },
    preferences: { ...emptyApplicationProfile.preferences, ...source.preferences },
  }
}
