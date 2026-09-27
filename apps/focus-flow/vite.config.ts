import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// Focus Flow uses a manual multi-entry Rollup config rather than CRXJS.
// The original developer tried CRXJS but kept this approach. The postbuild
// script (see package.json) copies manifest.json and icons into dist/.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        break: resolve(__dirname, 'break.html'),
        blocked: resolve(__dirname, 'blocked.html'),
        offscreen: resolve(__dirname, 'offscreen.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === 'background') return 'background.js'
          return 'assets/[name]-[hash].js'
        },
      },
    },
  },
})
