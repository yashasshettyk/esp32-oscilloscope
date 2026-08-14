import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // The Firmware tab imports ../firmware/oscilloscope.ino with ?raw so
      // the viewer always shows the real sketch rather than a copy that can
      // drift out of date. That path is outside the Vite root, so the dev
      // server needs explicit permission to read it.
      allow: ['..'],
    },
  },
})
