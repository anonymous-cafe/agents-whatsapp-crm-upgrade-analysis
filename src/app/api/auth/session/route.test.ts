import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from './route'

describe('auth session route', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('does not emit production debug logging for unauthenticated requests', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    const req = new NextRequest('http://localhost/api/auth/session')
    const res = await GET(req)

    expect(logSpy).not.toHaveBeenCalledWith('--- HITTING /api/auth/session GET ROUTE ---')
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ user: null, profile: null })
  })
})
