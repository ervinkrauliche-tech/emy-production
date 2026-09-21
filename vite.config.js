import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { emyDevAgentPlugin } from './scripts/emyDevAgentVitePlugin.js'

export default defineConfig({
  logLevel: 'error',
  // Tauri serves the bundled frontend from its own asset protocol. Relative
  // asset URLs are required; root-absolute /assets URLs can leave the window
  // blank in a clean installed/release build.
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    watch: {
      ignored: ['**/src-tauri/target/**'],
    },
    proxy: {
      '/__emy_dev_agent': {
        target: 'http://127.0.0.1:8765',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/__emy_dev_agent/, ''),
      },
    },
  },
  plugins: [
    react(),
    emyDevAgentPlugin(),
  ],
});
