// Entry point: turns env into dependencies, builds the app, hands it each request.
import { createApp } from './app.ts'
import { createAuthenticator } from './auth.ts'
import { createRuntimeDeps } from './deps.ts'
import type { AppEnv } from './env.ts'
import { consoleLogger } from './log.ts'

export function createAppFromEnv(env: AppEnv) {
  return createApp({
    db: env.DB,
    photos: env.PHOTOS,
    authenticate: createAuthenticator({
      environment: env.ENVIRONMENT,
      devAuthEmail: env.DEV_AUTH_EMAIL,
      teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
      aud: env.CF_ACCESS_AUD,
    }),
    runtime: createRuntimeDeps(),
    logger: consoleLogger,
    config: {
      publicUrl: env.PUBLIC_URL,
      maxUploadBytes: Number(env.MAX_UPLOAD_BYTES),
      uploadTokenTtlSeconds: Number(env.UPLOAD_TOKEN_TTL_SECONDS),
    },
  })
}

export default {
  fetch: (request, env) => createAppFromEnv(env).fetch(request),
  scheduled: async (_controller, env, context) => {
    context.waitUntil(createAppFromEnv(env).deleteStaleUploads())
  },
} satisfies ExportedHandler<AppEnv>
