import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, from, rpc, fetchMock } = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  fetchMock: vi.fn(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({ auth: { getUser }, from, rpc })),
}))

import { POST } from '@/app/api/recognize/route'

function request() {
  const form = new FormData()
  form.set('image', new File([new Uint8Array([255, 216, 255, 1])], 'photo.jpg', { type: 'image/jpeg' }))
  return new Request('http://localhost/api/recognize', { method: 'POST', body: form })
}

function cacheRead(data: unknown = null) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(async () => ({ data, error: null })),
  }
  from.mockReturnValue(query)
}

describe('POST /api/recognize daily quota', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('GEMINI_API_KEY', 'test-key')
    getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
    vi.stubGlobal('fetch', fetchMock)
    cacheRead()
  })

  it('returns 429 and does not reserve or call Gemini after the daily limit', async () => {
    rpc.mockResolvedValue({ data: false, error: null })

    const response = await POST(request())
    const body = await response.json()

    expect(response.status).toBe(429)
    expect(body.error).toContain('10 análises por dia')
    expect(rpc).toHaveBeenCalledWith('consume_scan_quota')
    expect(from).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fails closed when the quota RPC cannot be checked', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'XX000' } })

    const response = await POST(request())

    expect(response.status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not consume quota for a completed cache hit', async () => {
    cacheRead({ status: 'completed', suggestion: { name: 'Hot Wheels' }, raw_response: null, updated_at: new Date().toISOString() })

    const response = await POST(request())

    expect(response.status).toBe(200)
    expect(rpc).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
