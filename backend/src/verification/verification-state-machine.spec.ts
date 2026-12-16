import { BadRequestException } from '@nestjs/common'
import { assertVerificationTransition } from './verification-state-machine'

describe('verification-state-machine', () => {
  it('permits valid verification lifecycle transitions', () => {
    expect(assertVerificationTransition('REGISTERED', 'SUBMIT')).toBe('DOCUMENTS_SUBMITTED')
    expect(assertVerificationTransition('DOCUMENTS_SUBMITTED', 'START_REVIEW')).toBe('UNDER_REVIEW')
    expect(assertVerificationTransition('UNDER_REVIEW', 'APPROVE')).toBe('VERIFIED')
    expect(assertVerificationTransition('VERIFIED', 'REQUEST_UPDATE')).toBe('PENDING_UPDATE')
    expect(assertVerificationTransition('PENDING_UPDATE', 'SUBMIT')).toBe('DOCUMENTS_SUBMITTED')
    expect(assertVerificationTransition('UNDER_REVIEW', 'REJECT')).toBe('REJECTED')
    expect(assertVerificationTransition('VERIFIED', 'SUSPEND')).toBe('SUSPENDED')
    expect(assertVerificationTransition('VERIFIED', 'REOPEN')).toBe('PENDING_UPDATE')
    expect(assertVerificationTransition('SUSPENDED', 'REOPEN')).toBe('PENDING_UPDATE')
  })

  it('rejects invalid transitions across verification states', () => {
    expect(() => assertVerificationTransition('REGISTERED', 'APPROVE')).toThrow(
      BadRequestException,
    )
    expect(() => assertVerificationTransition('DOCUMENTS_SUBMITTED', 'APPROVE')).toThrow(
      BadRequestException,
    )
    expect(() => assertVerificationTransition('VERIFIED', 'SUBMIT')).toThrow(BadRequestException)
    expect(() => assertVerificationTransition('SUSPENDED', 'APPROVE')).toThrow(BadRequestException)
    expect(() => assertVerificationTransition('REJECTED', 'START_REVIEW')).toThrow(
      BadRequestException,
    )
  })
})
