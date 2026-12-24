import { defineConfig } from 'vite'

export default defineConfig({
  base: '/christmas-tree/',
  server: {
    port: 5173,
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
})
