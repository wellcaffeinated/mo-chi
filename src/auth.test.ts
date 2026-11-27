import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Authenticate, createAuthenticator, createCfAccessAuthenticator } from './auth.ts'

const TEAM = 'team.cloudflareaccess.com'
const AUD = 'test-aud'
const HOUR_SECONDS = 60 * 60

let authenticate: Authenticate
let privateKey: CryptoKey

beforeAll(async () => {
  const pair = await generateKeyPair('RS256')
  privateKey = pair.privateKey
  const jwk = { ...(await exportJWK(pair.publicKey)), alg: 'RS256', kid: 'k1' }
  authenticate = createCfAccessAuthenticator({
    teamDomain: TEAM,
    aud: AUD,
    keys: createLocalJWKSet({ keys: [jwk] }),
  })
})

function sign(claims: { email?: string; aud?: string; iss?: string; expiresIn?: number }) {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT(claims.email ? { email: claims.email } : {})
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(claims.iss ?? `https://${TEAM}`)
    .setAudience(claims.aud ?? AUD)
    .setIssuedAt(now)
    .setExpirationTime(now + (claims.expiresIn ?? HOUR_SECONDS))
    .sign(privateKey)
}

function requestWith(jwt?: string) {
  const headers: Record<string, string> = jwt ? { 'cf-access-jwt-assertion': jwt } : {}
  return new Request('https://example.test/healthz', { headers })
}

describe('createCfAccessAuthenticator', () => {
  it('returns the email from a valid JWT', async () => {
    const jwt = await sign({ email: 'sarah@example.com' })
    expect(await authenticate(requestWith(jwt))).toEqual({ email: 'sarah@example.com' })
  })

  it('rejects a missing header', async () => {
    expect(await authenticate(requestWith())).toBeNull()
  })

  it('rejects the wrong audience', async () => {
    const jwt = await sign({ email: 'sarah@example.com', aud: 'other' })
    expect(await authenticate(requestWith(jwt))).toBeNull()
  })

  it('rejects the wrong issuer', async () => {
    const jwt = await sign({ email: 'sarah@example.com', iss: 'https://evil.example' })
    expect(await authenticate(requestWith(jwt))).toBeNull()
  })

  it('rejects an expired JWT', async () => {
    const jwt = await sign({ email: 'sarah@example.com', expiresIn: -HOUR_SECONDS })
    expect(await authenticate(requestWith(jwt))).toBeNull()
  })

  it('rejects a JWT without an email', async () => {
    expect(await authenticate(requestWith(await sign({})))).toBeNull()
  })
})

describe('createAuthenticator', () => {
  it('allows dev auth in dev', async () => {
    const auth = createAuthenticator({
      environment: 'dev',
      devAuthEmail: 'dev@example.com',
      teamDomain: '',
      aud: '',
    })
    expect(await auth(requestWith())).toEqual({ email: 'dev@example.com' })
  })

  it('refuses dev auth in production', () => {
    const settings = {
      environment: 'production',
      devAuthEmail: 'dev@example.com',
      teamDomain: TEAM,
      aud: AUD,
    }
    expect(() => createAuthenticator(settings)).toThrow(/refusing to start/)
  })
})
