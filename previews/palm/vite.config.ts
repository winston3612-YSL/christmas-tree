import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
})
