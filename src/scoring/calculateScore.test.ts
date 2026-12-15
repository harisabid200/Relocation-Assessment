import { describe, expect, it } from 'vitest'
import { calculateWeightedScore, getOutcomeForScore } from './calculateScore'

describe('calculateWeightedScore', () => {
  it('computes weighted 0-10 score rounded to 2 decimals and ignores inactive criteria', () => {
    const score = calculateWeightedScore(
      [
        { id: 'c1', weight_percent: 40, active: true },
        { id: 'c2', weight_percent: 60, active: true },
        { id: 'c3', weight_percent: 50, active: false },
      ],
      { c1: 7.5, c2: 8.33, c3: 10 },
    )
    expect(score).toBe(8)
  })

  it('rejects empty active criteria or weights not totaling 100%', () => {
    expect(() =>
      calculateWeightedScore([{ id: 'c1', weight_percent: 100, active: false }], { c1: 8 }),
    ).toThrow(/no scoring criteria/i)
    expect(() =>
      calculateWeightedScore([{ id: 'c1', weight_percent: 95, active: true }], { c1: 8 }),
    ).toThrow(/total 100%/i)
  })

  it('rejects scores outside 0-10 or non-finite values', () => {
    const criteria = [{ id: 'c1', weight_percent: 100, active: true }]
    expect(() => calculateWeightedScore(criteria, { c1: -0.01 })).toThrow(/0 to 10/)
    expect(() => calculateWeightedScore(criteria, { c1: 10.01 })).toThrow(/0 to 10/)
    expect(() => calculateWeightedScore(criteria, { c1: Number.NaN })).toThrow(/0 to 10/)
  })
})

describe('getOutcomeForScore', () => {
  const thresholds = [
    { outcome_label: 'Strong fit', minimum_score: 7.5 },
    { outcome_label: 'Needs preparation', minimum_score: 0 },
    { outcome_label: 'Moderate fit', minimum_score: 4.5 },
  ]

  it('maps scores to the highest matching threshold', () => {
    expect(getOutcomeForScore(0, thresholds)).toBe('Needs preparation')
    expect(getOutcomeForScore(4.49, thresholds)).toBe('Needs preparation')
    expect(getOutcomeForScore(4.5, thresholds)).toBe('Moderate fit')
    expect(getOutcomeForScore(7.5, thresholds)).toBe('Strong fit')
    expect(getOutcomeForScore(10, thresholds)).toBe('Strong fit')
  })

  it('requires a threshold starting at 0 and a score in 0-10', () => {
    expect(() =>
      getOutcomeForScore(5, [{ outcome_label: 'Moderate', minimum_score: 1 }]),
    ).toThrow(/starting score of 0/i)
    expect(() => getOutcomeForScore(-1, thresholds)).toThrow(/0 to 10/)
    expect(() => getOutcomeForScore(10.1, thresholds)).toThrow(/0 to 10/)
  })
})
