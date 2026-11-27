// Who is calling. Cloudflare Access sits in front of the Worker and forwards a signed JWT;
// the Worker only verifies it (plan decision 4). See Satchel's src/auth/auth.ts.
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose'

const CF_ACCESS_HEADER = 'cf-access-jwt-assertion'
// Cloudflare Access signs with RS256 only; pinning it rules out alg confusion and "none".
const CF_ACCESS_ALGORITHMS = ['RS256']

export interface Identity {
  email: string
}

/** Resolves the caller, or null when the request carries no valid identity. */
export type Authenticate = (request: Request) => Promise<Identity | null>

export interface CfAccessOptions {
  teamDomain: string
  aud: string
  /** Key source for Access JWTs. Defaults to the team's remote JWKS; tests pass a local set. */
  keys?: JWTVerifyGetKey
  onError?: (error: unknown) => void
}

export function cfAccessCertsUrl(teamDomain: string): URL {
  return new URL(`https://${teamDomain}/cdn-cgi/access/certs`)
}

export function createCfAccessAuthenticator(options: CfAccessOptions): Authenticate {
  const keys = options.keys ?? createRemoteJWKSet(cfAccessCertsUrl(options.teamDomain))
  const onError = options.onError ?? (() => {})
  const verifyOptions = {
    algorithms: CF_ACCESS_ALGORITHMS,
    issuer: `https://${options.teamDomain}`,
    audience: options.aud,
    requiredClaims: ['exp', 'iat', 'email'],
  }
  return async (request) => {
    const jwt = request.headers.get(CF_ACCESS_HEADER)
    if (!jwt) return null
    try {
      const { payload } = await jwtVerify(jwt, keys, verifyOptions)
      return typeof payload.email === 'string' ? { email: payload.email } : null
    } catch (error) {
      onError(error)
      return null
    }
  }
}

/** Local development only: every request is this email. */
export function createDevAuthenticator(email: string): Authenticate {
  return async () => ({ email })
}

export interface AuthSettings {
  environment: string
  devAuthEmail?: string
  teamDomain: string
  aud: string
}

/** Picks the authenticator for the environment, refusing dev auth outside dev and test. */
export function createAuthenticator(settings: AuthSettings): Authenticate {
  if (settings.devAuthEmail) {
    assertDevAuthAllowed(settings.environment)
    return createDevAuthenticator(settings.devAuthEmail)
  }
  return createCfAccessAuthenticator({ teamDomain: settings.teamDomain, aud: settings.aud })
}

const DEV_AUTH_ENVIRONMENTS = new Set(['dev', 'test'])

function assertDevAuthAllowed(environment: string) {
  if (DEV_AUTH_ENVIRONMENTS.has(environment)) return
  throw new Error(`DEV_AUTH_EMAIL is set but ENVIRONMENT is "${environment}"; refusing to start`)
}
