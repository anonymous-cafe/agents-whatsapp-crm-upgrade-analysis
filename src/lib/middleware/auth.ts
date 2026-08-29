import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { verifyAccessToken, rotateRefreshToken } from '@/lib/auth'

export type VerifyAuthResult =
  | {
      success: true
      payload: { userId: string; email: string; role: string }
      userId: string
    }
  | {
      success: false
      response: NextResponse
    }

export async function resolveAuthUserFromCookies(): Promise<{ userId: string; email: string; role: string } | null> {
  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('accessToken')?.value
    const refreshToken = cookieStore.get('refreshToken')?.value

    let payload = accessToken ? verifyAccessToken(accessToken) : null

    if (!payload && refreshToken) {
      const rotation = await rotateRefreshToken(refreshToken)
      if (rotation) {
        payload = rotation.user
      }
    }

    return payload ?? null
  } catch {
    return null
  }
}

/**
 * Authentication middleware for protected API routes.
 * Handles access token verification and refresh token rotation.
 *
 * Usage:
 *   const authResult = await verifyAuth(req)
 *   if (!authResult.success) return authResult.response
 *   const { payload, tenantId } = authResult
 *
 * Returns:
 *   - On success: { success: true, payload, tenantId }
 *   - On failure: { success: false, response: NextResponse(401) }
 */
export async function verifyAuth(req: NextRequest): Promise<VerifyAuthResult> {
  try {
    const payload = await resolveAuthUserFromCookies()

    if (!payload) {
      return {
        success: false,
        response: NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401 }
        )
      }
    }

    return {
      success: true,
      payload,
      userId: payload.userId
    }
  } catch {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Authentication failed' },
        { status: 401 }
      )
    }
  }
}

/**
 * Extract tenantId from user profile.
 * Usually called after successful verifyAuth().
 *
 * Returns tenantId or null if profile not found.
 */
export async function getTenantIdFromUser(userId: string) {
  const { prisma } = await import('@/lib/prisma')
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: { tenantId: true }
    })
    return profile?.tenantId || null
  } catch {
    return null
  }
}

/**
 * Combined auth + tenant verification.
 * Returns both auth payload and tenantId in one call.
 *
 * Usage:
 *   const authResult = await verifyAuthWithTenant(req)
 *   if (!authResult.success) return authResult.response
 *   const { payload, tenantId } = authResult
 */
export async function verifyAuthWithTenant(req: NextRequest): Promise<
  | { success: true; payload: { userId: string; email: string; role: string }; tenantId: string }
  | { success: false; response: NextResponse }
> {
  const authResult = await verifyAuth(req)
  if (!authResult.success) {
    return authResult
  }

  const tenantId = await getTenantIdFromUser(authResult.userId)
  if (!tenantId) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Tenant context not found' },
        { status: 403 }
      )
    }
  }

  return {
    success: true,
    payload: authResult.payload,
    tenantId
  }
}
