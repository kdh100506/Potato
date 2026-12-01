import { lazy, Suspense, useEffect } from 'react'
import { useHashPath } from './hooks/useHashPath.ts'
import { reloadMe } from './services/auth.ts'
import MainLayout from './layouts/MainLayout.tsx'
import AppRouter from './routes/AppRouter.tsx'
import { prefetchRoutes } from './routes/routeLoaders.ts'
import { ErrorBoundary } from './components/ErrorPage.tsx'

const KioskPage = lazy(() => import('./pages/kiosk/KioskPage.tsx'))

export default function App() {
  const path = useHashPath()

  // 화면을 옮길 때마다 내 계정 정보를 다시 확인 (관리자 권한이 새로 생겼을 수 있음)
  useEffect(() => {
    reloadMe()
  }, [path])

  useEffect(() => {
    prefetchRoutes()
  }, [])

  // 셀프 인증 태블릿은 메뉴 없이 화면 전체로
  if (path.startsWith('/kiosk'))
    return (
      <ErrorBoundary resetKey={path}>
        <Suspense fallback={null}>
          <KioskPage />
        </Suspense>
      </ErrorBoundary>
    )

  return (
    <MainLayout path={path}>
      <ErrorBoundary resetKey={path}>
        <AppRouter path={path} />
      </ErrorBoundary>
    </MainLayout>
  )
}
