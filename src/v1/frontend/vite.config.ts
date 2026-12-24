import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

const frontendRoot = path.resolve(import.meta.dirname)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(frontendRoot, './src'),
    },
  },
  root: frontendRoot,
  build: {
    outDir: path.resolve(frontendRoot, '../../../dist/frontend'),
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/v1/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
      },
    },
  },
})
