import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

describe('worker', () => {
  it('answers /healthz with the signed-in email', async () => {
    const response = await exports.default.fetch('https://example.test/healthz')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, email: 'test@example.com' })
  })

  it('tells the web app who is signed in', async () => {
    const response = await exports.default.fetch('https://example.test/api/me')
    expect(await response.json()).toEqual({ email: 'test@example.com' })
  })

  it('answers 404 for an unknown route', async () => {
    const response = await exports.default.fetch('https://example.test/nope')
    expect(response.status).toBe(404)
  })
})
