import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    fs: {
      allow: ['..']
    }
  },
  optimizeDeps: {
    include: ['logging-middleware']
  },
  build: {
    commonjsOptions: {
      include: [/logging-middleware/, /node_modules/]
    }
  }
})
