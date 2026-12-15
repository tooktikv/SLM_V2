import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { srmDemo } from './srm-demo'

export default defineConfig({
  plugins: [react(), tailwindcss(), srmDemo()],
  server: { port: 5173, open: false },
})
