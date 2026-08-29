import { describe, expect, it } from 'vitest'
import {
  MEMBERSHIP_ANNUAL_PRICE_BDT,
  MEMBERSHIP_DURATION_DAYS,
  calculateMembershipExpiry,
  getMembershipStatus,
  isMembershipActive,
} from './membership'

describe('membership lifecycle', () => {
  it('uses the required annual pricing and duration', () => {
    expect(MEMBERSHIP_ANNUAL_PRICE_BDT).toBe(6000)
    expect(MEMBERSHIP_DURATION_DAYS).toBe(365)
  })

  it('calculates a 365-day expiry from the activation date', () => {
    const base = new Date('2025-01-01T00:00:00.000Z')
    const expiry = calculateMembershipExpiry(base)

    expect(expiry.getUTCFullYear()).toBe(2026)
    expect(expiry.getUTCMonth()).toBe(0)
    expect(expiry.getUTCDate()).toBe(1)
  })

  it('treats pending and expired states as not active', () => {
    expect(getMembershipStatus({ membershipStatus: 'pending_activation', isVerified: false, membershipExpiresAt: null })).toBe('pending_activation')
    expect(getMembershipStatus({ membershipStatus: 'expired', isVerified: true, membershipExpiresAt: new Date('2024-01-01') })).toBe('expired')
    expect(isMembershipActive({ membershipStatus: 'active', isVerified: true, membershipExpiresAt: new Date(Date.now() + 60_000) })).toBe(true)
    expect(isMembershipActive({ membershipStatus: 'suspended', isVerified: true, membershipExpiresAt: new Date(Date.now() + 60_000) })).toBe(false)
  })
})
