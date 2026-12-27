import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function resolveBasePath(): string {
  const raw = process.env.VITE_BASE_PATH?.trim()
  if (!raw || raw === '/') return '/'
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

// https://vite.dev/config/
export default defineConfig({
  base: resolveBasePath(),
  plugins: [react()],
  server: {
    // Vite rechaza dominios externos; `npm run tunnel` entra por *.loca.lt.
    allowedHosts: ['.loca.lt'],
  },
})
