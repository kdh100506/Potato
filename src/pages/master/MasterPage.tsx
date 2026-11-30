import { useState } from 'react'
import { masterApi } from '../../services/api.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { signOut } from '../../services/auth.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import { Button, Card, EmptyState, Narrow, Tabs, Top } from '../../components/ui/index.ts'
import ApplicationsTab from './ApplicationsTab.tsx'
import PlacesTab from './PlacesTab.tsx'
import ReportsTab from './ReportsTab.tsx'

type Tab = 'requests' | 'places' | 'reports'

/** 서비스 관리자 (#/master) — 로그인은 일반 로그인과 같아요. 서비스 관리자 계정이 아니면 안내만 보여줘요 */
export default function MasterPage() {
  return (
    <RequireLogin message="서비스 관리자 계정으로 로그인하면 제휴 요청과 관광지, 문의·신고를 관리할 수 있어요.">
      <MasterGate />
    </RequireLogin>
  )
}

function MasterGate() {
  const { user } = useAuth()
  if (user?.role === 'master') return <MasterDashboard />
  return (
    <Narrow>
      <Card>
        <EmptyState
          icon="admin_panel_settings"
          title="서비스 관리자만 볼 수 있어요"
          description={`지금 @${user?.username} 계정으로 로그인돼 있어요.`}
          action={
            <Button size="md" href="#/">
              홈으로
            </Button>
          }
        />
      </Card>
    </Narrow>
  )
}

function MasterDashboard() {
  const [tab, setTab] = useState<Tab>('requests')
  const apps = useLive(() => masterApi.applications().catch(handleAuthError), [])
  const places = useLive(() => masterApi.places().catch(handleAuthError), [])
  const reports = useLive(() => masterApi.inquiries().catch(handleAuthError), [])
  const pending = (apps.data ?? []).filter((a) => a.status === 'pending').length
  // 처리가 필요한 것: 확인 중인 신고 + 답변 안 한 포테이토 문의 (포토존 문의는 관광지가 답변)
  const openReports = (reports.data ?? []).filter((r) => (r.kind === 'report' || r.target === 'service') && r.status === 'open').length

  const refreshAll = () => {
    apps.refresh()
    places.refresh()
  }

  return (
    <>
      <div className="master-head">
        <Top upper="포테이토 서비스 관리자" title={pending ? `확인할 제휴 요청이\n${pending}건 있어요` : '새 제휴 요청이 없어요'} />
        <Button variant="grey" size="sm" onClick={() => signOut()}>
          로그아웃
        </Button>
      </div>
      <Tabs<Tab>
        items={[
          { key: 'requests', label: '제휴 요청', count: pending },
          { key: 'places', label: '관광지', count: places.data?.length },
          { key: 'reports', label: '문의·신고', count: openReports },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'requests' && <ApplicationsTab applications={apps.data} error={apps.error} onChange={refreshAll} />}
      {tab === 'reports' && <ReportsTab reports={reports.data} error={reports.error} />}
      {tab === 'places' && <PlacesTab places={places.data} error={places.error} onChange={refreshAll} />}
    </>
  )
}
