import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Vite rechaza dominios externos; `npm run tunnel` entra por *.loca.lt.
    allowedHosts: ['.loca.lt'],
  },
})
