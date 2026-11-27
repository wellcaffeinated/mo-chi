// The Worker's bindings and vars, as declared in wrangler.jsonc. Only worker.ts reads them.
export interface AppEnv {
  DB: D1Database
  PHOTOS: R2Bucket
  ENVIRONMENT: string
  PUBLIC_URL: string
  CF_ACCESS_TEAM_DOMAIN: string
  CF_ACCESS_AUD: string
  TIMEZONE: string
  MAX_UPLOAD_BYTES: string
  UPLOAD_TOKEN_TTL_SECONDS: string
  DEV_AUTH_EMAIL?: string
}
