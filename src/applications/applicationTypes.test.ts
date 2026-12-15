import { describe, expect, it } from 'vitest'
import { emptyApplicationProfile, normalizeApplicationProfile } from './applicationTypes'

describe('normalizeApplicationProfile', () => {
  it('preserves exact age and partial fields while filling missing groups', () => {
    const normalized = normalizeApplicationProfile({
      personal: { age: '29', currentCountry: 'Pakistan' },
      languages: 'English C1',
    })
    expect(normalized.personal.age).toBe('29')
    expect(normalized.personal.currentCountry).toBe('Pakistan')
    expect(normalized.personal.citizenships).toBe('')
    expect(normalized.languages).toBe('English C1')
    expect(normalized.finances).toEqual(emptyApplicationProfile.finances)
  })

  it('returns emptyApplicationProfile for null, primitives, or arrays', () => {
    expect(normalizeApplicationProfile(null)).toEqual(emptyApplicationProfile)
    expect(normalizeApplicationProfile('bad')).toEqual(emptyApplicationProfile)
    expect(normalizeApplicationProfile([])).toEqual(emptyApplicationProfile)
  })
})
