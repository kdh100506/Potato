import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './style/index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorPage.tsx'
import { startKoreanWrap } from './utils/koreanWrap.ts'
import { startTheme } from './services/theme.ts'

const root = document.getElementById('root')!

// "끌 수 있어요" 같은 말 덩어리가 줄바꿈으로 갈라지지 않게
// 브라우저 기본 경고 말풍선은 쓰지 않아요 (입력칸 밑 문구로 보여줘요)
document.addEventListener('invalid', (e) => e.preventDefault(), true)

startKoreanWrap(root)
startTheme()

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary resetKey="app">
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
