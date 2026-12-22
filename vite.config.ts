import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const api = 'http://localhost:' + (process.env.PORT ?? 3001)
export default defineConfig({ plugins: [react()], server: { port: 5173, strictPort: true, proxy: { '/api': api, '/w/': api, '/ocr': api } } })
