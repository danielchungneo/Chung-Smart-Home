import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/hunt/',
  build: {
    outDir: 'hunt',
    emptyOutDir: true,
    target: ['es2020'],
    sourcemap: false,
  },
  server: {
    port: 3000,
    // /api/* are Vercel functions: run `npm run dev:api` alongside.
    proxy: { '/api': 'http://localhost:3001' },
  },
})
