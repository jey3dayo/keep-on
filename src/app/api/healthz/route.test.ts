import { describe, expect, it } from 'vite-plus/test'
import { GET } from './route'

describe('GET /api/healthz', () => {
  it('未認証で 200 と { ok: true } を返す', async () => {
    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(response.headers.get('Cache-Control')).toBe('no-store, max-age=0')
  })
})
