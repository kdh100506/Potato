import type { ReactNode } from 'react'
import CallBanner from '../components/CallBanner.tsx'
import TabBar from '../components/TabBar.tsx'
import DialogHost from '../components/DialogHost.tsx'

/** 모든 화면 공통: 상단 호출 배너 + 본문 + 하단 탭 */
export default function MainLayout({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="app">
      <CallBanner path={path} />
      <main className="page">{children}</main>
      <TabBar path={path} />
      <DialogHost />
    </div>
  )
}
