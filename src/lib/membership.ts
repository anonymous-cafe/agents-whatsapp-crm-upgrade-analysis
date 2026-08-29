export const MEMBERSHIP_ANNUAL_PRICE_BDT = 6000
export const MEMBERSHIP_DURATION_DAYS = 365

export type MembershipState =
  | 'pending_activation'
  | 'active'
  | 'suspended'
  | 'renewed'
  | 'expired'

export interface MembershipEvaluationInput {
  membershipStatus?: string | null
  isVerified?: boolean | null
  membershipExpiresAt?: Date | string | null
}

export function calculateMembershipExpiry(from: Date | string): Date {
  const base = new Date(from)
  const expiry = new Date(base)
  expiry.setUTCDate(expiry.getUTCDate() + MEMBERSHIP_DURATION_DAYS)
  return expiry
}

export function getMembershipStatus(input: MembershipEvaluationInput): MembershipState {
  const status = (input.membershipStatus || 'pending_activation').toLowerCase()
  const expiresAt = input.membershipExpiresAt ? new Date(input.membershipExpiresAt) : null
  const activeVerified = input.isVerified === true

  if (status === 'pending_activation' || status === 'pending') {
    return 'pending_activation'
  }

  if (status === 'suspended') {
    return 'suspended'
  }

  if (status === 'renewed') {
    return 'renewed'
  }

  if (status === 'expired' || (expiresAt && expiresAt.getTime() <= Date.now())) {
    return 'expired'
  }

  if (status === 'active' || activeVerified) {
    return 'active'
  }

  return 'pending_activation'
}

export function isMembershipActive(input: MembershipEvaluationInput): boolean {
  const status = getMembershipStatus(input)
  return status === 'active' || status === 'renewed'
}

export function normalizeMembershipStatus(value?: string | null): MembershipState {
  const normalized = (value || 'pending_activation').toLowerCase()

  switch (normalized) {
    case 'pending':
    case 'pending_activation':
      return 'pending_activation'
    case 'active':
      return 'active'
    case 'suspended':
      return 'suspended'
    case 'renewed':
      return 'renewed'
    case 'expired':
      return 'expired'
    default:
      return 'pending_activation'
  }
}
