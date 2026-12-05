import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: ['www.speedmaxx.shirdi.com', 'speedmaxx.shirdi.com', 'localhost'],
  },
  preview: {
    allowedHosts: ['www.speedmaxx.shirdi.com', 'speedmaxx.shirdi.com', 'localhost'],
  },
})
