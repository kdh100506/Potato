import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    // 개발 중에는 /api 요청을 포테이토 서버(3001번 포트)로 넘긴다
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001', // 포토존 사진
    },
  },
})
