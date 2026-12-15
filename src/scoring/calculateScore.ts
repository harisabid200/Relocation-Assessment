export type WeightedCriterion = {
  id: string
  weight_percent: number
  active: boolean
}

export type OutcomeThreshold = {
  outcome_label: string
  minimum_score: number
}

export function calculateWeightedScore(criteria: WeightedCriterion[], scores: Record<string, number>) {
  const activeCriteria = criteria.filter((criterion) => criterion.active)
  if (activeCriteria.length === 0) throw new Error('The active rubric has no scoring criteria.')
  const totalWeight = activeCriteria.reduce((sum, criterion) => sum + criterion.weight_percent, 0)
  if (Math.abs(totalWeight - 100) > 0.000001) throw new Error('Active criterion weights must total 100%.')

  const weightedTotal = activeCriteria.reduce((sum, criterion) => {
    const score = scores[criterion.id]
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      throw new Error(`Enter a score from 0 to 10 for ${criterion.id}.`)
    }
    return sum + score * criterion.weight_percent
  }, 0)

  return Math.round((weightedTotal / 100) * 100) / 100
}

export function getOutcomeForScore(score: number, thresholds: OutcomeThreshold[]) {
  if (!Number.isFinite(score) || score < 0 || score > 10) throw new Error('The final score must be from 0 to 10.')
  const ordered = [...thresholds].sort((left, right) => left.minimum_score - right.minimum_score)
  if (ordered.length === 0 || ordered[0].minimum_score !== 0) {
    throw new Error('Outcome thresholds must include a starting score of 0.')
  }
  const threshold = ordered.filter((item) => item.minimum_score <= score).at(-1)
  if (!threshold) throw new Error('No outcome threshold matches this score.')
  return threshold.outcome_label
}
