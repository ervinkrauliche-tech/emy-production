import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { emyDevAgentPlugin } from './scripts/emyDevAgentVitePlugin.js'

export default defineConfig({
  logLevel: 'error',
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
