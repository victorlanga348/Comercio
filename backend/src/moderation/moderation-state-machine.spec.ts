import { BadRequestException } from '@nestjs/common'
import {
  assertInvestigationTransition,
  assertReportTransition,
  computeReportDedupeKey,
  normalizeReportText,
} from './moderation-state-machine'

describe('moderation-state-machine', () => {
  it('validates allowed report transitions and blocks invalid transitions', () => {
    expect(assertReportTransition('SUBMITTED', 'TRIAGE')).toBe('TRIAGED')
    expect(assertReportTransition('TRIAGED', 'START_INVESTIGATION')).toBe('UNDER_INVESTIGATION')
    expect(assertReportTransition('UNDER_INVESTIGATION', 'REQUEST_RESPONSE')).toBe(
      'AWAITING_RESPONSE',
    )
    expect(assertReportTransition('AWAITING_RESPONSE', 'SUSPEND_SUPPLIER')).toBe('RESOLVED')
    expect(assertReportTransition('RESOLVED', 'CLOSE')).toBe('CLOSED')
    expect(assertReportTransition('SUBMITTED', 'MARK_ABUSIVE')).toBe('ABUSIVE')
    expect(assertReportTransition('TRIAGED', 'DISMISS')).toBe('DISMISSED')

    expect(() => assertReportTransition('CLOSED', 'TRIAGE')).toThrow(BadRequestException)
    expect(() => assertReportTransition('SUBMITTED', 'NO_ACTION')).toThrow(BadRequestException)
    expect(() => assertReportTransition('DISMISSED', 'SUSPEND_SUPPLIER')).toThrow(
      BadRequestException,
    )
  })

  it('validates investigation transitions strictly', () => {
    expect(assertInvestigationTransition('OPEN', 'PAUSE')).toBe('PAUSED')
    expect(assertInvestigationTransition('PAUSED', 'RESUME')).toBe('OPEN')
    expect(assertInvestigationTransition('OPEN', 'CONCLUDE')).toBe('CONCLUDED')
    expect(assertInvestigationTransition('PAUSED', 'CANCEL')).toBe('CANCELLED')

    expect(() => assertInvestigationTransition('CONCLUDED', 'RESUME')).toThrow(BadRequestException)
    expect(() => assertInvestigationTransition('CANCELLED', 'CONCLUDE')).toThrow(BadRequestException)
  })

  it('normalizes report descriptions deterministically for deduplication', () => {
    expect(normalizeReportText('  Produto   Vencido!!\nEm Maputo  ')).toBe(
      'produto vencido em maputo',
    )
    const k1 = computeReportDedupeKey(
      'u1',
      's1',
      'FOOD_SAFETY_OR_QUALITY',
      'Produto   Vencido em Maputo',
    )
    const k2 = computeReportDedupeKey(
      'u1',
      's1',
      'FOOD_SAFETY_OR_QUALITY',
      'produto vencido em maputo!',
    )
    const k3 = computeReportDedupeKey(
      'u2',
      's1',
      'FOOD_SAFETY_OR_QUALITY',
      'produto vencido em maputo!',
    )
    expect(k1).toHaveLength(64)
    expect(k1).toBe(k2)
    expect(k1).not.toBe(k3)
  })
})
