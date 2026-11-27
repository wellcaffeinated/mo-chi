import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// The dev server proxies the API to `pnpm dev` (wrangler) so the browser sees one origin,
// as it will in production.
const WORKER_ORIGIN = process.env.WORKER_ORIGIN ?? 'http://localhost:8787'

export default defineConfig({
  root: import.meta.dirname,
  plugins: [svelte()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '/api': WORKER_ORIGIN, '/healthz': WORKER_ORIGIN },
  },
})
