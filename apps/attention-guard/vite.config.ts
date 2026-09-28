import { crx } from '@crxjs/vite-plugin'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { defineConfig } from 'vite'
import manifest from './manifest.config'

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  build: {
    // blocked.html is web-accessible rather than a direct manifest page, so it
    // needs an explicit Rollup entry for Vite to process its React module.
    rollupOptions: {
      input: { blocked: resolve(__dirname, 'blocked.html') },
    },
  },
})
