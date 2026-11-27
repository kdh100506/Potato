import { useHashPath } from './hooks/useHashPath.ts'
import MainLayout from './layouts/MainLayout.tsx'
import AppRouter from './routes/AppRouter.tsx'

export default function App() {
  const path = useHashPath()
  return (
    <MainLayout path={path}>
      <AppRouter path={path} />
    </MainLayout>
  )
}
